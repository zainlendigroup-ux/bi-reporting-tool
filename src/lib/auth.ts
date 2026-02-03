import NextAuth from "next-auth";
import AzureADProvider from "next-auth/providers/azure-ad";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export const authOptions = {
  providers: [
    AzureADProvider({
      clientId: process.env.AZURE_AD_CLIENT_ID!,
      clientSecret: process.env.AZURE_AD_CLIENT_SECRET!,
      tenantId: process.env.AZURE_AD_TENANT_ID,
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }: any) {
      // JIT Provisioning
      const { data, error } = await supabase
        .from('users')
        .upsert({ 
          email: user.email,
          full_name: user.name,
          external_id: profile.oid,
        }, { onConflict: 'email' });
      
      return true;
    },
    async session({ session, token }: any) {
      // Add tenant_id to session
      const { data } = await supabase
        .from('users')
        .select('tenant_id')
        .eq('email', session.user.email)
        .single();
      
      session.user.tenantId = data?.tenant_id;
      return session;
    },
  },
};

