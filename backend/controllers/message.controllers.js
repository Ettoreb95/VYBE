import Message from "../models/message.model.js";

export const markAsRead = async (req, res, next) => { 
  try { 
    const userId = req.userId; 
    const { conversationId } = req.params; 

    // Marca tutti i messaggi non ancora letti da questo utente 
    await Message.updateMany( 
      { 
        conversationId, 
        "readBy.user": { $ne: userId }, 
        sender: { $ne: userId } 
      }, 
      { 
        $addToSet: { 
          readBy: { user: userId, readAt: new Date() } 
        } 
      } 
    ); 

    // Emetti evento socket per notificare il mittente 
    const io = req.app.get("io"); 
    if (io) { 
      io.to(conversationId).emit("messages_read", { 
        conversationId, 
        readBy: userId 
      }); 
    } 

    return res.status(200).json({ success: true, message: "Messages marked as read" }); 
  } catch (error) { 
    next(error); 
  } 
};

