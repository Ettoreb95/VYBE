import RefreshToken from '../models/RefreshToken.js';

class RefreshTokenRepository {
  async create(data) {
    return RefreshToken.create(data);
  }
  async updateOne(filter, update) {
    return RefreshToken.updateOne(filter, update);
  }
  async updateMany(filter, update) {
    return RefreshToken.updateMany(filter, update);
  }
  async findOne(filter) {
    return RefreshToken.findOne(filter);
  }
}

export default new RefreshTokenRepository();
