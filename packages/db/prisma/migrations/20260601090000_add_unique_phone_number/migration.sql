-- Ensure one account per phone for credentials login
CREATE UNIQUE INDEX "User_phoneNumber_key" ON "User"("phoneNumber");
