import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return new Response("Method not allowed",{status:405});
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
 const client=createClient(url,anon,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}});
 const {data:{user},error}=await client.auth.getUser();if(error||!user)return Response.json({error:"Unauthorized"},{status:401});
 const schema=client.schema("globorabook"),out:Record<string,unknown>={exported_at:new Date().toISOString(),user_id:user.id,email:user.email,phone:user.phone};
 const tasks=[
 ["profiles",()=>schema.from("profiles").select("*").eq("user_id",user.id)],
 ["posts",()=>schema.from("posts").select("*").eq("author_id",user.id)],
 ["post_likes",()=>schema.from("post_likes").select("*").eq("user_id",user.id)],
 ["post_comments",()=>schema.from("post_comments").select("*").eq("author_id",user.id)],
 ["follow_requests",()=>schema.from("follow_requests").select("*").or("requester_id.eq."+user.id+",target_id.eq."+user.id)],
 ["blocks",()=>schema.from("blocks").select("*").eq("blocker_id",user.id)],
 ["conversations",()=>schema.from("conversations").select("*").or("user_a.eq."+user.id+",user_b.eq."+user.id)],
 ["notifications",()=>schema.from("notifications").select("*").eq("recipient_id",user.id)],
 ["reports",()=>schema.from("reports").select("*").eq("reporter_id",user.id)],
 ["user_settings",()=>schema.from("user_settings").select("*").eq("user_id",user.id)]
 ] as const;
 for(const [name,run] of tasks){const {data,error}=await run();if(error)return Response.json({error:"Could not export "+name,details:error.message},{status:500});out[name]=data||[];}
 const conversations=(out.conversations||[]) as {id:string}[];
 if(conversations.length){const {data,error}=await schema.from("messages").select("*").in("conversation_id",conversations.map(c=>c.id));if(error)return Response.json({error:error.message},{status:500});out.messages=data||[];}else out.messages=[];
 return new Response(JSON.stringify(out,null,2),{headers:{"Content-Type":"application/json","Content-Disposition":"attachment; filename=globorabook-data-export.json","Cache-Control":"no-store"}});
});