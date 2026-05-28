import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import argon2 from "argon2";
import {PrismaAdapter} from "@next-auth/prisma-adapter";
import {prisma} from "@repo/db";
import Credentials from "next-auth/providers/credentials";

export const {handlers,auth,signIn,signOut}=NextAuth({
    adapter:PrismaAdapter(prisma),
    providers:[
        GoogleProvider({
            clientId:process.env.GOOGLE_CLIENT_ID as string,
            clientSecret:process.env.GOOGLE_CLIENT_SECRET as string,
        }),
        Credentials({
            name:"Emails or Phone login",
            credentials:{
                identifier:{},
                password:{}
            },
            async authorize(credentials){
                const identifier=String(credentials?.identifier || "").trim();
                const password=String(credentials?.password || "");

                if(!identifier || !password) return null;

                const user=await prisma.user.findFirst({
                    where:{
                        OR:[
                            {email:identifier},
                            {phoneNumber:identifier}
                        ]
                    }
                })
                
                if(!user || !user.password) return null;

                const isValid=await argon2.verify(user.password,password);

                if(!isValid) return null;

                return user;
            },

                

        }),
    ]
})