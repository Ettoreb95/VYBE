import User from '../models/user.model.js';

class UserRepository {
  async findByEmailHash(emailHash) {
    return User.findOne({ emailHash });
  }
  async findById(id) {
    return User.findById(id);
  }
  async create(data) {
    const user = new User(data);
    await user.save();
    return user;
  }
  async updateOne(filter, update) {
    return User.updateOne(filter, update);
  }
  async save(user, options = {}) {
    return user.save(options);
  }
  async updateMany(filter, update) {
    return User.updateMany(filter, update);
  }
}

export default new UserRepository();
