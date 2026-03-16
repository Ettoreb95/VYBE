import Comment from '../models/comment.model.js';

class CommentRepository {
  async findById(id, projection = null, options = {}) {
    return Comment.findById(id, projection, options);
  }
  async findOne(filter, projection = null, options = {}) {
    return Comment.findOne(filter, projection, options);
  }
  async find(filter, projection = null, options = {}) {
    return Comment.find(filter, projection, options);
  }
  async create(data) {
    const doc = new Comment(data);
    await doc.save();
    return doc;
  }
  async updateById(id, update, options = { new: true }) {
    return Comment.findByIdAndUpdate(id, update, { new: true, ...options });
  }
  async deleteById(id) {
    return Comment.findByIdAndDelete(id);
  }
  async countDocuments(filter = {}) {
    return Comment.countDocuments(filter);
  }

  // Domain-specific
  async findByPost(postId, { sort = { createdAt: 1 }, limit = null } = {}) {
    let q = Comment.find({ post: postId }).sort(sort);
    if (limit) q = q.limit(Number(limit));
    return q;
  }
  async findByAuthor(authorId, { sort = { createdAt: -1 }, limit = null } = {}) {
    let q = Comment.find({ author: authorId }).sort(sort);
    if (limit) q = q.limit(Number(limit));
    return q;
  }
}

export default new CommentRepository();

