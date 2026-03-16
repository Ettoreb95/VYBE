import Post from '../models/post.model.js';

class PostRepository {
  async findById(id, projection = null, options = {}) {
    return Post.findById(id, projection, options);
  }
  async findOne(filter, projection = null, options = {}) {
    return Post.findOne(filter, projection, options);
  }
  async find(filter, projection = null, options = {}) {
    return Post.find(filter, projection, options);
  }
  async create(data) {
    const doc = new Post(data);
    await doc.save();
    return doc;
  }
  async updateById(id, update, options = { new: true }) {
    return Post.findByIdAndUpdate(id, update, { new: true, ...options });
  }
  async deleteById(id) {
    return Post.findByIdAndDelete(id);
  }
  async countDocuments(filter = {}) {
    return Post.countDocuments(filter);
  }

  // Domain-specific
  async findByAuthor(authorId, { status = null, limit = null, sort = { createdAt: -1 } } = {}) {
    const filter = { author: authorId };
    if (status) filter.status = status;
    let q = Post.find(filter).sort(sort);
    if (limit) q = q.limit(Number(limit));
    return q;
  }
  async findPublished(filter = {}, projection = null, options = {}) {
    return Post.find({ status: 'published', ...filter }, projection, options);
  }
  async incrementEngagementScore(postId, delta = 1) {
    return Post.updateOne({ _id: postId }, { $inc: { engagementScore: delta } });
  }
}

export default new PostRepository();

