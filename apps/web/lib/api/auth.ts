import { prisma } from "@repo/db";
import { auth } from "../auth";
import { ApiError } from "./errors";

export async function requireApiUser() {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new ApiError(401, "UNAUTHORIZED", "You must be logged in to access this resource");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new ApiError(401, "UNAUTHORIZED", "User session is invalid");
  }

  return user;
}
