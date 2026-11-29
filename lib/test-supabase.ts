import { supabase } from "./supabase";

async function testConnection() {
  const { error } = await supabase.auth.getSession();

  if (error) {
    console.log("Connection error:", error.message);
  } else {
    console.log("Supabase connection initialized successfully!");
  }
}

testConnection();
