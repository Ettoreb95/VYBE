import User from "../models/user.model.js"; 
import AppError from "../utils/AppError.js"; 
import { ErrorCodes } from "../utils/errorCodes.js"; 
 
// BLOCK 
export const blockUser = async (req, res, next) => { 
  try { 
    const userId = req.userId; 
    const { targetId } = req.params; 
 
    if (userId === targetId) { 
      return next(new AppError("Cannot block yourself", 400, ErrorCodes.VALIDATION_ERROR)); 
    } 
 
    await User.findByIdAndUpdate(userId, { 
      $addToSet: { blockedUsers: targetId }, 
      $pull: { following: targetId, followers: targetId } 
    }); 
 
    await User.findByIdAndUpdate(targetId, { 
      $pull: { following: userId, followers: userId } 
    }); 
 
    return res.status(200).json({ success: true, message: "User blocked" }); 
  } catch (error) { 
    next(error); 
  } 
}; 
 
export const unblockUser = async (req, res, next) => { 
  try { 
    const userId = req.userId; 
    const { targetId } = req.params; 
 
    await User.findByIdAndUpdate(userId, { 
      $pull: { blockedUsers: targetId } 
    }); 
 
    return res.status(200).json({ success: true, message: "User unblocked" }); 
  } catch (error) { 
    next(error); 
  } 
}; 
 
// MUTE 
export const muteUser = async (req, res, next) => { 
  try { 
    const userId = req.userId; 
    const { targetId } = req.params; 
 
    if (userId === targetId) { 
      return next(new AppError("Cannot mute yourself", 400, ErrorCodes.VALIDATION_ERROR)); 
    } 
 
    await User.findByIdAndUpdate(userId, { 
      $addToSet: { mutedUsers: targetId } 
    }); 
 
    return res.status(200).json({ success: true, message: "User muted" }); 
  } catch (error) { 
    next(error); 
  } 
}; 
 
export const unmuteUser = async (req, res, next) => { 
  try { 
    const userId = req.userId; 
    const { targetId } = req.params; 
 
    await User.findByIdAndUpdate(userId, { 
      $pull: { mutedUsers: targetId } 
    }); 
 
    return res.status(200).json({ success: true, message: "User unmuted" }); 
  } catch (error) { 
    next(error); 
  } 
};
