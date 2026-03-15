import User from '../models/user.model.js';

/**
 * UserRepository — unica via di accesso al model User per tutti i service.
 * I service NON devono importare User direttamente.
 */
class UserRepository {
  async findByEmailHash(emailHash) {
    return User.findOne({ emailHash });
  }

  async findById(id) {
    return User.findById(id);
  }

  async findOne(filter) {
    return User.findOne(filter);
  }

  async findByIdWithSelect(id, fields) {
    return User.findById(id).select(fields);
  }

  async findWithPopulate(id, populateField, selectFields) {
    return User.findById(id).populate(populateField, selectFields);
  }

  async findOneWithPopulate(filter, populateField, selectFields) {
    return User.findOne(filter).populate(populateField, selectFields);
  }

  async findByUsername(username) {
    return User.findOne({ username });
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

  async countDocuments(filter = {}) {
    return User.countDocuments(filter);
  }

  async aggregate(pipeline) {
    return User.aggregate(pipeline);
  }

  /**
   * Incrementa i tentativi di login falliti.
   * Se raggiunge la soglia (default 5), imposta il lock per lockDurationMs.
   */
  async incrementLoginAttempts(userId, { threshold = 5, lockDurationMs = 15 * 60 * 1000 } = {}) {
    const user = await this.findById(userId);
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
