import { TOTP, Secret } from 'otpauth';

export const authenticator = {
  generateSecret() {
    const s = new Secret({ size: 20 });
    return s.base32;
  },
  keyuri(user, service, secret) {
    const t = new TOTP({
      issuer: service,
      label: user,
      secret: Secret.fromBase32(secret),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });
    return t.toString();
  },
};

export const totp = {
  options: { algorithm: 'SHA1', digits: 6, step: 30, window: 0, epoch: undefined },
  generate(secret, opts = {}) {
    const t = new TOTP({
      secret: Secret.fromBase32(secret),
      algorithm: this.options.algorithm,
      digits: this.options.digits,
      period: this.options.step,
    });
    const timestamp = opts.epoch ?? this.options.epoch;
    return timestamp ? t.generate({ timestamp }) : t.generate();
  },
  check(token, secret) {
    const t = new TOTP({
      secret: Secret.fromBase32(secret),
      algorithm: this.options.algorithm,
      digits: this.options.digits,
      period: this.options.step,
    });
    return t.validate({ token: String(token), window: this.options.window }) !== null;
  },
};
