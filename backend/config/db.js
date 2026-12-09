const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require('mongoose')

const connectDB = async ()=>{
    try{
        const connection = await mongoose.connect(process.env.MONGO_URI)
        console.log(`MongoDB conected ${connection.connection.host}`)

    }catch(error){
        console.log("MongoDB connection error", error.message)
        process.exit(1)
    }
}

module.exports = connectDB