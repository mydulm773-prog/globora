import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return new Response("Method not allowed",{status:405});
 const url=Deno.env.get("SUPABASE_URL")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const client=createClient(url,anon,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}});
 const {data:{user},error}=await client.auth.getUser();if(error||!user)return Response.json({error:"Unauthorized"},{status:401});
 const body=await req.json().catch(()=>({}));if(body.confirmation!=="DELETE MY GLOBORA BOOK ACCOUNT")return Response.json({error:"Confirmation text does not match."},{status:400});
 if(!service)return Response.json({error:"Secure deletion service is not configured."},{status:503});
 const admin=createClient(url,service);const {error:deleteError}=await admin.auth.admin.deleteUser(user.id);
 if(deleteError)return Response.json({error:deleteError.message},{status:500});
 return Response.json({success:true,message:"Account deletion completed."});
});