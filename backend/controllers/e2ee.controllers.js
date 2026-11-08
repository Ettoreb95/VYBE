import deviceService from '../services/device.service.js';
import prekeyService from '../services/prekey.service.js';
import backupService from '../services/backup.service.js';

export const createDevice = async (req, res, next) => {
  try {
    const result = await deviceService.registerDevice({
      userId: req.userId,
      payload: req.body || {},
    });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const listDevices = async (req, res, next) => {
  try {
    const result = await deviceService.listDevices({ userId: req.userId });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const revokeDevice = async (req, res, next) => {
  try {
    const result = await deviceService.revokeDevice({
      userId: req.userId,
      deviceId: req.params.deviceId,
    });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const rotateDevicePreKeys = async (req, res, next) => {
  try {
    const result = await prekeyService.rotatePreKeys({
      userId: req.userId,
      deviceId: req.params.deviceId,
      payload: req.body || {},
    });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const getUserPrekeyBundle = async (req, res, next) => {
  try {
    const result = await prekeyService.getPrekeyBundle({ userId: req.params.userId });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const createBackup = async (req, res, next) => {
  try {
    const result = await backupService.createOrRotateBackup({
      userId: req.userId,
      payload: req.body || {},
    });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const getBackup = async (req, res, next) => {
  try {
    const result = await backupService.getBackup({ userId: req.userId });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

export const removeBackup = async (req, res, next) => {
  try {
    const result = await backupService.deleteBackup({ userId: req.userId });
    return res.status(result.statusCode).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};
