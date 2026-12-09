import { createHmac, randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { User } from "./models.js";
const secret=process.env.AUTH_TOKEN_SECRET??"development-only-change-this-secret-before-production";
export type Role="owner"|"admin"|"operator"|"viewer";
export interface AuthContext{userId:string;organizationId:string;role:Role;email:string}
export function hashPassword(password:string){const salt=randomBytes(16).toString("hex");return "scrypt:"+salt+":"+scryptSync(password,salt,64).toString("hex")}
export function verifyPassword(password:string,encoded:string){const [scheme,salt,expected]=encoded.split(":");if(scheme!=="scrypt"||!salt||!expected)return false;const actual=scryptSync(password,salt,64),target=Buffer.from(expected,"hex");return actual.length===target.length&&timingSafeEqual(actual,target)}
const b64=(v:string)=>Buffer.from(v).toString("base64url");
export function issueAccessToken(c:AuthContext){const h=b64(JSON.stringify({alg:"HS256",typ:"JWT"})),p=b64(JSON.stringify({...c,exp:Math.floor(Date.now()/1000)+900})),u=h+"."+p;return u+"."+createHmac("sha256",secret).update(u).digest("base64url")}
export function readAccessToken(t:string):AuthContext|null{const p=t.split(".");if(p.length!==3)return null;const u=p[0]+"."+p[1],sig=createHmac("sha256",secret).update(u).digest(),given=Buffer.from(p[2],"base64url");if(sig.length!==given.length||!timingSafeEqual(sig,given))return null;try{const v=JSON.parse(Buffer.from(p[1],"base64url").toString()) as AuthContext&{exp:number};if(!v.exp||v.exp<=Date.now()/1000||!v.userId||!v.organizationId)return null;return{userId:v.userId,organizationId:v.organizationId,role:v.role,email:v.email}}catch{return null}}
export const createRefreshToken=()=>randomBytes(48).toString("base64url");
export const digestToken=(t:string)=>createHash("sha256").update(t).digest("hex");
export async function authenticate(req:Request,res:Response,next:NextFunction){try{const h=req.header("authorization")??"",t=h.startsWith("Bearer ")?h.slice(7):"",a=t?readAccessToken(t):null;if(!a){res.status(401).json({error:{code:"UNAUTHENTICATED",message:"A valid access token is required"}});return}const user=await User.findById(a.userId).select("memberships");if(!user){res.status(401).json({error:{code:"USER_NOT_FOUND",message:"Account no longer exists"}});return}const membership=(user.memberships as any[]).find(item=>String(item.organization)===a.organizationId);if(!membership){res.status(403).json({error:{code:"MEMBERSHIP_REVOKED",message:"Organization membership is no longer active"}});return}res.locals.auth={...a,role:membership.role};next()}catch(error){next(error)}}
export function allowRoles(...roles:Role[]){return(_req:Request,res:Response,next:NextFunction)=>{const a=res.locals.auth as AuthContext|undefined;if(!a||!roles.includes(a.role)){res.status(403).json({error:{code:"FORBIDDEN",message:"Your role cannot perform this action"}});return}next()}}
export const asyncRoute=(fn:(req:Request,res:Response)=>Promise<unknown>)=>(req:Request,res:Response,next:NextFunction)=>{void fn(req,res).catch(next)};
