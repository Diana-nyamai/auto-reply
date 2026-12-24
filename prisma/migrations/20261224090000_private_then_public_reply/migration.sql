ALTER TYPE "Action" ADD VALUE 'PRIVATE_THEN_PUBLIC_REPLY';

ALTER TABLE "AutomationRule" ADD COLUMN "publicReplyTemplate" TEXT;

ALTER TABLE "AutomationExecution"
    ADD COLUMN "publicReply" TEXT,
    ADD COLUMN "publicProviderActionId" TEXT;
