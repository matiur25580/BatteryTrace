import mongoose from "mongoose";
import { app } from "./app.js";
import { env } from "./config.js";
import { logger } from "./logger.js";
async function main(){ await mongoose.connect(env.MONGODB_URI,{serverSelectionTimeoutMS:5000}); const server=app.listen(env.PORT,()=>logger.info({port:env.PORT},"BatteryTrace API listening")); const shutdown=async()=>{server.close(async()=>{await mongoose.disconnect();process.exit(0);});}; process.on("SIGTERM",shutdown);process.on("SIGINT",shutdown); }
main().catch(error=>{logger.fatal({err:error},"startup failed");process.exit(1);});
