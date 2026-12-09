const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
    username:{
        type:String,
        required:[true, "Username is required"],
        unique:[true, "Username must be unique"],
        trim: true,
        lowercase: true,
        minlength: 3,
        maxlength: 20,
        match: [
        /^[a-zA-Z0-9_]+$/,
        "Username can contain only letters, numbers and underscores",
      ],
    },
    password:{
        type:String,
        required:true,
        minlength:6
    },
    isOnline:{
        type:Boolean,
        default:false
    },
    lastseen:{
        type:Date,
        default:Date.now
    }
},
{
    timestamps:true
}
)

module.exports = mongoose.model("User", userSchema)