import User from '../models/user.model.js';

/**
 * UserRepository — unica via di accesso al model User per tutti i service.
 * I service NON devono importare User direttamente.
 *
 * SECURITY: findById e findOne escludono per default i campi sensibili.
 * Usare findByIdWithSelect(id, '+twoFactorSecret') solo dove strettamente necessario
 * (es. verifica 2FA in auth.service).
 */

// Campi sensibili esclusi di default da tutte le query che tornano documenti utente
const SENSITIVE_FIELDS =
  '-password -twoFactorSecret -resetPasswordToken -resetOtp -resetOtpExpires -verifyOtp -securityQuestions -securityQuestionsUpdatedAt';

class UserRepository {
  async findByEmailHash(emailHash) {
    return User.findOne({ emailHash }).select(SENSITIVE_FIELDS);
  }

  async findById(id) {
    return User.findById(id).select(SENSITIVE_FIELDS);
  }

  async findOne(filter) {
    return User.findOne(filter).select(SENSITIVE_FIELDS);
  }

  /**
   * Usare per query che richiedono campi sensibili (es. login, 2FA verify).
   * Esempio: findByIdWithSelect(id, '+twoFactorSecret -password')
   */
  async findByIdWithSelect(id, fields) {
    return User.findById(id).select(fields);
  }

  /**
   * Usare per login: serve password + campi sicurezza, NON twoFactorSecret.
   * Esempio: findOneWithSelect({ emailHash }, '+password -twoFactorSecret')
   */
  async findOneWithSelect(filter, fields) {
    return User.findOne(filter).select(fields);
  }

  async findWithPopulate(id, populateField, selectFields) {
    const query = User.findById(id);
    if (populateField && typeof populateField === 'object') {
      query.populate(populateField);
    } else if (populateField) {
      query.populate(populateField, selectFields);
    }
    return query.select(SENSITIVE_FIELDS);
  }

  async findOneWithPopulate(filter, populateField, selectFields) {
    const query = User.findOne(filter);
    if (populateField && typeof populateField === 'object') {
      query.populate(populateField);
    } else if (populateField) {
      query.populate(populateField, selectFields);
    }
    return query.select(SENSITIVE_FIELDS);
  }

  async findByUsername(username) {
    return User.findOne({ username }).select(SENSITIVE_FIELDS);
  }

  async create(data) {
    const user = new User(data);
    await user.save();
    return user;
  }

  async updateOne(filter, update, options = {}) {
    return User.updateOne(filter, update, options);
  }

  async findByIdAndUpdate(id, update, options = {}) {
    return User.findByIdAndUpdate(id, update, options);
  }

  async save(user, options = {}) {
    return user.save(options);
  }

  async updateMany(filter, update) {
    return User.updateMany(filter, update);
  }

  async deleteOne(filter) {
    return User.deleteOne(filter);
  }

  async countDocuments(filter = {}) {
    return User.countDocuments(filter);
  }

  async aggregate(pipeline) {
    return User.aggregate(pipeline);
  }

  /**
   * Incrementa i tentativi di login falliti.
   * Usa findByIdWithSelect per accedere ai campi sicurezza senza esporre twoFactorSecret.
   */
  async incrementLoginAttempts(userId, { threshold = 5, lockDurationMs = 15 * 60 * 1000 } = {}) {
    const user = await this.findByIdWithSelect(userId, '+loginAttempts +loginLockedUntil');
    if (!user) return null;
    const attempts = (user.loginAttempts || 0) + 1;
    user.loginAttempts = attempts;
    if (attempts >= threshold) {
      user.loginLockedUntil = new Date(Date.now() + lockDurationMs);
      user.loginAttempts = 0;
    }
    await user.save({ validateBeforeSave: false });
    return user;
  }

  /**
   * Reset dei metadati di login dopo un login riuscito.
   */
  async resetLoginMetadata(userId) {
    return this.updateOne(
      { _id: userId },
      { $unset: { loginAttempts: 1, loginLockedUntil: 1 }, $set: { lastLogin: new Date() } },
    );
  }
}

export default new UserRepository();
