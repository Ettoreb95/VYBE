export const signUpService = async ({
  username,
  email,
  password,
  name,
  surname,
  age,
  country,
  sex,
  bio,
  profession,
  req,
  deps,
}) => {
  const {
    User,
    RefreshToken,
    genToken,
    bcrypt,
    crypto,
    AppError,
    validateSignupInput,
    validatePersonalData,
    ErrorCodes,
    logger,
    track,
    hashSha256Lowercase,
  } = deps;

  logger.info('Signup Request:', {
    username,
    email,
    name,
    surname,
    age,
    country,
    sex,
    bio,
    profession,
  });

  const accountValidation = validateSignupInput({ username, email, password });
  if (!accountValidation.valid) {
    let errorMessage = accountValidation.error;
    let code = accountValidation.code || ErrorCodes.VALIDATION_ERROR;

    if (accountValidation.field === 'username')
      errorMessage = 'Nome utente non valido (3-30 caratteri alfanumerici).';
    if (accountValidation.field === 'email') errorMessage = 'Formato email non valido.';
    if (accountValidation.field === 'password') {
      errorMessage =
        'La password deve essere di almeno 8 caratteri, contenere un numero e una maiuscola.';
      code = ErrorCodes.VALIDATION_ERROR;
    }

    throw new AppError(errorMessage, 400, code, accountValidation.field);
  }

  const personalDataValidation = validatePersonalData({ name, surname, age, country, sex });
  if (!personalDataValidation.valid) {
    const firstErrorField = Object.keys(personalDataValidation.errors)[0];
    const errorMessage = personalDataValidation.errors[firstErrorField];
    throw new AppError(errorMessage, 400, ErrorCodes.VALIDATION_ERROR, firstErrorField);
  }

  const existingUser = await User.findOne({
    $or: [{ emailHash: hashSha256Lowercase(email) }, { username }],
  });
  if (existingUser) {
    if (existingUser.email === email) {
      throw new AppError(
        'Email già registrata. Prova ad accedere.',
        400,
        ErrorCodes.VALIDATION_ERROR,
        'email',
      );
    }
    if (existingUser.username === username) {
      throw new AppError(
        'Nome utente già in uso. Scegli un altro.',
        400,
        ErrorCodes.VALIDATION_ERROR,
        'username',
      );
    }
    throw new AppError('Utente già registrato.', 400, ErrorCodes.USER_EXISTS);
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const newUser = new User({
    username,
    email,
    password: hashedPassword,
    name,
    surname,
    age,
    country,
    sex,
    bio: bio || '',
    profession: profession || '',
  });

  await newUser.save();

  const verifyOtp = Math.floor(100000 + Math.random() * 900000).toString();
  const hashedVerifyOtp = await bcrypt.hash(verifyOtp, 10);
  newUser.verifyOtp = hashedVerifyOtp;
  newUser.verifyOtpExpires = Date.now() + 24 * 60 * 60 * 1000;
  await newUser.save();

  if (process.env.NODE_ENV !== 'production') {
    logger.info(`[DEV] Email verify OTP for ${newUser.email}: ${verifyOtp}`);
  }

  let accessToken;
  try {
    accessToken = genToken(newUser._id);
  } catch (tokenError) {
    logger.error('Token generation failed:', { error: tokenError.message });
    throw new AppError(
      'Errore del server. Riprova tra qualche istante.',
      500,
      ErrorCodes.INTERNAL_ERROR,
    );
  }

  const refreshToken = crypto.randomBytes(64).toString('hex');
  const familyId =
    (crypto.randomUUID && crypto.randomUUID()) || crypto.randomBytes(16).toString('hex');
  await RefreshToken.create({
    token: refreshToken,
    family: familyId,
    userId: newUser._id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    deviceInfo: req.get('user-agent') || '',
  });

  await track('user_signup', newUser._id, {}, req);

  return {
    statusCode: 201,
    message: 'User registered successfully',
    user: newUser,
    accessToken,
    refreshToken,
  };
};

export const signInService = async ({ email, password, req, deps }) => {
  const {
    User,
    RefreshToken,
    genToken,
    bcrypt,
    crypto,
    AppError,
    validateEmail,
    validatePassword,
    ErrorCodes,
    logger,
    track,
    saveAuditLog,
    hashSha256Lowercase,
  } = deps;

  const emailValidation = validateEmail(email);
  if (!emailValidation.valid) {
    throw new AppError(emailValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'email');
  }

  const passwordValidation = validatePassword(password);
  if (!passwordValidation.valid) {
    throw new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');
  }

  const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
  if (!user) {
    throw new AppError(req.t('auth.invalid_credentials'), 400, ErrorCodes.INVALID_CREDENTIALS);
  }

  if (user.loginLockedUntil && user.loginLockedUntil.getTime() > Date.now()) {
    return {
      statusCode: 429,
      body: {
        success: false,
        message: req.t('auth.invalid_credentials'),
        code: ErrorCodes.ACCOUNT_LOCKED,
      },
    };
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    const attempts = (user.loginAttempts || 0) + 1;
    user.loginAttempts = attempts;
    if (attempts >= 3) {
      user.loginLockedUntil = new Date(Date.now() + 15 * 60 * 1000);
      user.loginAttempts = 0;
    }
    await user.save({ validateBeforeSave: false });
    return {
      statusCode: 400,
      body: {
        success: false,
        message: req.t('auth.invalid_credentials'),
        code: ErrorCodes.INVALID_CREDENTIALS,
      },
    };
  }

  try {
    const parts = String(user.password).split('$');
    const cost = parts.length > 2 ? parseInt(parts[2], 10) : NaN;
    if (!isNaN(cost) && cost < 12) {
      const newHash = await bcrypt.hash(password, 12);
      await User.updateOne({ _id: user._id }, { $set: { password: newHash } });
    }
  } catch {}

  let accessToken;
  try {
    accessToken = genToken(user._id);
  } catch (tokenError) {
    logger.error('Token generation failed:', { error: tokenError.message });
    throw new AppError('Error generating authentication token', 500, ErrorCodes.INTERNAL_ERROR);
  }

  const refreshToken = crypto.randomBytes(64).toString('hex');
  const familyId =
    (crypto.randomUUID && crypto.randomUUID()) || crypto.randomBytes(16).toString('hex');
  await RefreshToken.create({
    token: refreshToken,
    family: familyId,
    userId: user._id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    deviceInfo: req.get('user-agent') || '',
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lastLogin = user.lastLoginDate ? new Date(user.lastLoginDate) : null;
  if (lastLogin) lastLogin.setHours(0, 0, 0, 0);
  const isNewDay = !lastLogin || lastLogin.getTime() < today.getTime();
  const isConsecutive = lastLogin && today.getTime() - lastLogin.getTime() === 86400000;
  let loginStreak = user.loginStreak || 0;
  if (isNewDay) {
    loginStreak = isConsecutive ? loginStreak + 1 : 1;
  }
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        loginAttempts: 0,
        loginLockedUntil: null,
        lastLoginAt: new Date(),
        lastLoginIP: req.ip || req.headers['x-forwarded-for'] || '',
        lastLoginDate: isNewDay ? new Date() : user.lastLoginDate || new Date(),
        loginStreak,
      },
    },
  );

  await track('user_signin', user._id, {}, req);
  await saveAuditLog({ action: 'LOGIN', req, userId: user._id, success: true });

  return {
    statusCode: 200,
    message: 'Logged in successfully',
    user,
    accessToken,
    refreshToken,
  };
};

export const logoutAllService = async ({ userId, accessToken, deps }) => {
  const { RefreshToken, jwt, redisClient, AppError, ErrorCodes } = deps;

  if (!userId) {
    throw new AppError('Unauthorized', 401, ErrorCodes.UNAUTHORIZED);
  }

  await RefreshToken.updateMany({ userId }, { $set: { revoked: true, revokedAt: new Date() } });

  if (accessToken) {
    let ttl = 15 * 60;
    try {
      const decoded = jwt.decode(accessToken);
      if (decoded?.exp) {
        const rem = decoded.exp - Math.floor(Date.now() / 1000);
        if (rem > 0) ttl = rem;
      }
    } catch {}
    try {
      await redisClient.setEx(`blacklist:${accessToken}`, ttl, '1');
    } catch {}
  }

  return { statusCode: 200, message: 'Logged out from all devices' };
};

export const logoutService = async ({ userId, accessToken, refreshToken, req, deps }) => {
  const { RefreshToken, jwt, redisClient, saveAuditLog } = deps;

  if (refreshToken) {
    await RefreshToken.updateOne(
      { token: refreshToken },
      { $set: { revoked: true, revokedAt: new Date() } },
    );
  }

  if (accessToken) {
    let ttl = 15 * 60;
    try {
      const decoded = jwt.decode(accessToken);
      if (decoded?.exp) {
        const rem = decoded.exp - Math.floor(Date.now() / 1000);
        if (rem > 0) ttl = rem;
      }
    } catch {}
    try {
      await redisClient.setEx(`blacklist:${accessToken}`, ttl, '1');
    } catch {}
  }

  await saveAuditLog({ action: 'LOGOUT', req, userId: userId || 'anonymous', success: true });

  return { statusCode: 200, message: 'Logged out successfully' };
};

export const refreshService = async ({ oldToken, userAgent, deps }) => {
  const { RefreshToken, crypto, genToken, AppError, ErrorCodes } = deps;

  if (!oldToken) {
    throw new AppError('Missing refresh token', 401, ErrorCodes.UNAUTHORIZED);
  }

  const tokenDoc = await RefreshToken.findOne({ token: oldToken });
  if (!tokenDoc) {
    throw new AppError('Invalid refresh token', 401, ErrorCodes.UNAUTHORIZED);
  }

  if (tokenDoc.revoked || tokenDoc.revokedAt || tokenDoc.expiresAt < new Date()) {
    if (tokenDoc.family && tokenDoc.userId) {
      await RefreshToken.updateMany(
        { family: tokenDoc.family, userId: tokenDoc.userId, revoked: false },
        { $set: { revoked: true, revokedAt: new Date() } },
      );
    }
    return {
      statusCode: 401,
      clearCookies: true,
      body: {
        success: false,
        message: 'Refresh token reuse detected',
        code: ErrorCodes.UNAUTHORIZED,
      },
    };
  }

  tokenDoc.revoked = true;
  tokenDoc.revokedAt = new Date();
  await tokenDoc.save();

  const newRefresh = crypto.randomBytes(64).toString('hex');
  await RefreshToken.create({
    token: newRefresh,
    family: tokenDoc.family,
    userId: tokenDoc.userId,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    deviceInfo: userAgent || '',
  });

  const newAccess = genToken(tokenDoc.userId);

  return {
    statusCode: 200,
    message: 'Tokens refreshed',
    accessToken: newAccess,
    refreshToken: newRefresh,
  };
};

export const getMeService = async ({ userId, deps }) => {
  const { User, AppError, ErrorCodes } = deps;

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
  }
  return { statusCode: 200, user };
};

export const forgotPasswordService = async ({ email, deps }) => {
  const { User, crypto, nodemailer, logger, AppError, ErrorCodes, hashSha256Lowercase } = deps;

  if (!email) {
    throw new AppError('Email is required', 400, ErrorCodes.VALIDATION_ERROR, 'email');
  }

  const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });

  if (!user) {
    return {
      statusCode: 200,
      message: 'If an account with that email exists, a reset link has been sent.',
    };
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  user.resetPasswordExpires = Date.now() + 60 * 60 * 1000;

  await user.save({ validateBeforeSave: false });

  const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const message = {
    from: `"VYBE Support" <${process.env.SMTP_USER}>`,
    to: user.email,
    subject: 'Password Reset Request',
    text: `You requested a password reset. Please go to this link to reset your password: \n\n ${resetUrl} \n\n If you did not request this, please ignore this email.`,
    html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2>Reset Your Password</h2>
                    <p>You requested a password reset for your VYBE account.</p>
                    <p>Please click the button below to reset your password. This link is valid for 1 hour.</p>
                    <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background-color: #6366f1; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset Password</a>
                    <p style="margin-top: 24px; font-size: 12px; color: #6b7280;">If you did not request this, please ignore this email.</p>
                </div>
            `,
  };

  try {
    await transporter.sendMail(message);

    return {
      statusCode: 200,
      message: 'If an account with that email exists, a reset link has been sent.',
    };
  } catch (emailError) {
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save({ validateBeforeSave: false });

    logger.error('Email send failed:', emailError);
    throw new AppError('Email could not be sent', 500, ErrorCodes.INTERNAL_ERROR);
  }
};

export const requestResetService = async ({ email, deps }) => {
  const { User, bcrypt, AppError, validateEmail, ErrorCodes, hashSha256Lowercase } = deps;

  const emailValidation = validateEmail(email);
  if (!emailValidation.valid) {
    throw new AppError(emailValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'email');
  }

  const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
  if (!user) {
    return {
      statusCode: 200,
      message: 'If an account with that email exists, a reset code has been sent.',
    };
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const hashedOtp = await bcrypt.hash(otp, 10);

  user.resetOtp = hashedOtp;
  user.resetOtpExpires = Date.now() + 15 * 60 * 1000;
  await user.save();

  const result = {
    statusCode: 200,
    message: 'If an account with that email exists, a reset code has been sent.',
  };

  if (process.env.NODE_ENV !== 'production') {
    result.debugOtp = otp;
  }

  return result;
};

export const confirmResetService = async ({ email, otp, newPassword, req, deps }) => {
  const {
    User,
    bcrypt,
    AppError,
    validatePassword,
    ErrorCodes,
    saveAuditLog,
    hashSha256Lowercase,
  } = deps;

  if (!email || !otp || !newPassword) {
    throw new AppError('All fields are required', 400, ErrorCodes.VALIDATION_ERROR);
  }

  const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
  if (!user) {
    throw new AppError('User not found', 404, ErrorCodes.USER_NOT_FOUND);
  }

  if (!user.resetOtpExpires || user.resetOtpExpires < Date.now()) {
    throw new AppError('Reset code expired', 400, 'EXPIRED_OTP');
  }

  const isMatch = await bcrypt.compare(otp, user.resetOtp);
  if (!isMatch) {
    throw new AppError('Invalid reset code', 400, 'INVALID_OTP');
  }

  const passwordValidation = validatePassword(newPassword);
  if (!passwordValidation.valid) {
    throw new AppError(passwordValidation.error, 400, ErrorCodes.VALIDATION_ERROR, 'password');
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12);
  user.password = hashedPassword;
  user.resetOtp = undefined;
  user.resetOtpExpires = undefined;
  await user.save();
  await saveAuditLog({ action: 'CHANGE_PASSWORD', req, userId: user._id, success: true });

  return { statusCode: 200, message: 'Password reset successfully' };
};

export const verifyEmailService = async ({ email, otp, deps }) => {
  const { User, bcrypt, AppError, ErrorCodes, hashSha256Lowercase } = deps;

  if (!email || !otp) {
    throw new AppError('Email and OTP are required', 400, ErrorCodes.VALIDATION_ERROR);
  }

  const user = await User.findOne({ emailHash: hashSha256Lowercase(email) });
  if (!user) {
    throw new AppError('User not found', 404, ErrorCodes.NOT_FOUND);
  }

  if (user.isVerified) {
    return { statusCode: 200, message: 'Email already verified' };
  }

  if (!user.verifyOtpExpires || user.verifyOtpExpires < Date.now()) {
    throw new AppError('Verification code expired', 400, 'EXPIRED_OTP');
  }

  const isMatch = await bcrypt.compare(otp, user.verifyOtp);
  if (!isMatch) {
    throw new AppError('Invalid verification code', 400, 'INVALID_OTP');
  }

  user.isVerified = true;
  user.verifyOtp = null;
  user.verifyOtpExpires = null;
  await user.save();

  return { statusCode: 200, message: 'Email verified successfully' };
};
