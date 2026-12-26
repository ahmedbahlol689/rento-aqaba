-- Initial Rento marketplace schema for PostgreSQL.
CREATE TYPE "UserRole" AS ENUM ('RENTER', 'LENDER', 'BOTH', 'ADMIN');
CREATE TYPE "BookingStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'PAID', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'DISPUTED');
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "IdentityDocumentType" AS ENUM ('JORDAN_NATIONAL_ID', 'PASSPORT');
CREATE TYPE "ItemApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "CancellationActor" AS ENUM ('RENTER', 'LENDER', 'ADMIN');
CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED');
CREATE TYPE "HandoverType" AS ENUM ('PICKUP', 'RETURN');
CREATE TYPE "LocationReviewStatus" AS ENUM ('CLEAR', 'PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "PrivacyRequestType" AS ENUM ('ACCESS', 'CORRECT', 'DELETE', 'OBJECT', 'WITHDRAW_CONSENT', 'COMPLAINT');
CREATE TYPE "PrivacyRequestStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'COMPLETED', 'REJECTED');

CREATE TABLE "User" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT,
  "nationalId" TEXT,
  "isVerified" BOOLEAN NOT NULL DEFAULT false,
  "emailVerified" BOOLEAN NOT NULL DEFAULT false,
  "phoneVerified" BOOLEAN NOT NULL DEFAULT false,
  "role" "UserRole" NOT NULL DEFAULT 'RENTER',
  "avatarUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX "User_nationalId_key" ON "User"("nationalId");

CREATE TABLE "Category" (
  "id" TEXT NOT NULL,
  "nameAr" TEXT NOT NULL,
  "nameEn" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "icon" TEXT NOT NULL,
  "description" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

CREATE TABLE "Item" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "dailyPrice" DECIMAL(10,2) NOT NULL,
  "weeklyPrice" DECIMAL(10,2),
  "securityDeposit" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "city" TEXT NOT NULL DEFAULT 'Aqaba',
  "area" TEXT NOT NULL,
  "location" TEXT,
  "images" TEXT[] NOT NULL,
  "rules" TEXT,
  "isAvailable" BOOLEAN NOT NULL DEFAULT true,
  "isApproved" BOOLEAN NOT NULL DEFAULT false,
  "approvalStatus" "ItemApprovalStatus" NOT NULL DEFAULT 'PENDING',
  "moderationNote" TEXT,
  "moderatedById" TEXT,
  "moderatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Item_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Item_slug_key" ON "Item"("slug");
CREATE INDEX "Item_categoryId_city_isAvailable_approvalStatus_idx" ON "Item"("categoryId", "city", "isAvailable", "approvalStatus");
CREATE INDEX "Item_ownerId_createdAt_idx" ON "Item"("ownerId", "createdAt");

CREATE TABLE "Booking" (
  "id" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "renterId" TEXT NOT NULL,
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3) NOT NULL,
  "totalDays" INTEGER NOT NULL,
  "itemFee" DECIMAL(10,2) NOT NULL,
  "serviceFee" DECIMAL(10,2) NOT NULL,
  "commissionRate" DECIMAL(5,4) NOT NULL DEFAULT 0.03,
  "depositAmount" DECIMAL(10,2) NOT NULL,
  "totalPrice" DECIMAL(10,2) NOT NULL,
  "status" "BookingStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
  "handoverCode" TEXT,
  "agreementAt" TIMESTAMP(3),
  "agreementVersion" TEXT NOT NULL DEFAULT 'rento-2026-10-v1',
  "cancellationFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "cancelledAt" TIMESTAMP(3),
  "cancellationReason" TEXT,
  "cancelledById" TEXT,
  "cancelledByRole" "CancellationActor",
  "paymentReference" TEXT,
  "requestExpiresAt" TIMESTAMP(3),
  "locationReviewStatus" "LocationReviewStatus" NOT NULL DEFAULT 'CLEAR',
  "locationRiskSummary" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Booking_handoverCode_key" ON "Booking"("handoverCode");
CREATE UNIQUE INDEX "Booking_paymentReference_key" ON "Booking"("paymentReference");
CREATE INDEX "Booking_itemId_startDate_endDate_status_idx" ON "Booking"("itemId", "startDate", "endDate", "status");
CREATE INDEX "Booking_renterId_status_createdAt_idx" ON "Booking"("renterId", "status", "createdAt");

CREATE TABLE "Review" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "reviewerId" TEXT NOT NULL,
  "revieweeId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "comment" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Review_bookingId_key" ON "Review"("bookingId");
CREATE INDEX "Review_revieweeId_createdAt_idx" ON "Review"("revieweeId", "createdAt");

CREATE TABLE "VerificationDocument" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "documentType" "IdentityDocumentType" NOT NULL,
  "idFrontPath" TEXT NOT NULL,
  "idBackPath" TEXT,
  "selfiePath" TEXT NOT NULL,
  "documentExpiresAt" TIMESTAMP(3),
  "faceMatchPassed" BOOLEAN,
  "livenessPassed" BOOLEAN,
  "providerReference" TEXT,
  "consentAt" TIMESTAMP(3) NOT NULL,
  "privacyNoticeVersion" TEXT NOT NULL,
  "rejectionReason" TEXT,
  "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "reviewedById" TEXT,
  CONSTRAINT "VerificationDocument_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "VerificationDocument_status_createdAt_idx" ON "VerificationDocument"("status", "createdAt");
CREATE INDEX "VerificationDocument_userId_createdAt_idx" ON "VerificationDocument"("userId", "createdAt");

CREATE TABLE "SavedItem" (
  "userId" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SavedItem_pkey" PRIMARY KEY ("userId", "itemId")
);
CREATE INDEX "SavedItem_userId_createdAt_idx" ON "SavedItem"("userId", "createdAt");

CREATE TABLE "Dispute" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "openedById" TEXT NOT NULL,
  "resolvedById" TEXT,
  "subject" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" "DisputeStatus" NOT NULL DEFAULT 'OPEN',
  "bookingStatusBefore" "BookingStatus" NOT NULL DEFAULT 'ACTIVE',
  "resolution" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "resolvedAt" TIMESTAMP(3),
  CONSTRAINT "Dispute_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Dispute_status_createdAt_idx" ON "Dispute"("status", "createdAt");
CREATE INDEX "Dispute_bookingId_idx" ON "Dispute"("bookingId");

CREATE TABLE "PrivacyRequest" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "PrivacyRequestType" NOT NULL,
  "status" "PrivacyRequestStatus" NOT NULL DEFAULT 'OPEN',
  "details" TEXT NOT NULL,
  "resolution" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "resolvedAt" TIMESTAMP(3),
  "resolvedById" TEXT,
  CONSTRAINT "PrivacyRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PrivacyRequest_userId_status_createdAt_idx" ON "PrivacyRequest"("userId", "status", "createdAt");
CREATE INDEX "PrivacyRequest_status_createdAt_idx" ON "PrivacyRequest"("status", "createdAt");
CREATE TABLE "HandoverEvidence" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "uploadedById" TEXT NOT NULL,
  "type" "HandoverType" NOT NULL,
  "objectPath" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HandoverEvidence_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "HandoverEvidence_objectPath_key" ON "HandoverEvidence"("objectPath");
CREATE INDEX "HandoverEvidence_bookingId_type_createdAt_idx" ON "HandoverEvidence"("bookingId", "type", "createdAt");

ALTER TABLE "Item" ADD CONSTRAINT "Item_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Item" ADD CONSTRAINT "Item_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_renterId_fkey" FOREIGN KEY ("renterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_revieweeId_fkey" FOREIGN KEY ("revieweeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VerificationDocument" ADD CONSTRAINT "VerificationDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedItem" ADD CONSTRAINT "SavedItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedItem" ADD CONSTRAINT "SavedItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Dispute" ADD CONSTRAINT "Dispute_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Dispute" ADD CONSTRAINT "Dispute_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Dispute" ADD CONSTRAINT "Dispute_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "HandoverEvidence" ADD CONSTRAINT "HandoverEvidence_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HandoverEvidence" ADD CONSTRAINT "HandoverEvidence_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "PrivacyRequest" ADD CONSTRAINT "PrivacyRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PrivacyRequest" ADD CONSTRAINT "PrivacyRequest_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;