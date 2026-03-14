import Ad from '../models/ad.model.js';

export const trackAdClick = async (req, res) => {
  try {
    const ad = await Ad.findByIdAndUpdate(
      req.params.id,
      { $inc: { clicks: 1 } },
      { new: true },
    );
    if (!ad) return res.status(404).json({ success: false, message: 'Ad not found' });
    return res.status(204).send();
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
