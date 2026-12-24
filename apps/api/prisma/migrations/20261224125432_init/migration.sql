-- CreateTable
CREATE TABLE "Tenant" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "locale" TEXT NOT NULL DEFAULT 'mr',
    "settings" JSONB NOT NULL DEFAULT '{}',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "passwordHash" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'mr',
    "uiMode" TEXT NOT NULL DEFAULT 'SIMPLE',
    "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "refreshHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "userAgent" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordReset" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "usedAt" TIMESTAMPTZ(3),

    CONSTRAINT "PasswordReset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessUnit" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "BusinessUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "farmId" UUID,
    "role" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" UUID,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdempotencyKey" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "route" TEXT NOT NULL,
    "response" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attachment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "uploadedById" UUID,
    "category" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Attachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Farm" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "businessUnitId" UUID,
    "ownerName" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "state" TEXT,
    "district" TEXT,
    "taluka" TEXT,
    "village" TEXT,
    "pinCode" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "capacity" INTEGER,
    "businessType" TEXT,
    "registrationNo" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Farm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shed" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lengthM" DECIMAL(14,3),
    "widthM" DECIMAL(14,3),
    "capacity" INTEGER NOT NULL,
    "ventilation" TEXT,
    "coolingSystem" TEXT,
    "heatingSystem" TEXT,
    "feeders" INTEGER,
    "drinkers" INTEGER,
    "waterSystem" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Shed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Equipment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "shedId" UUID,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "serialNo" TEXT,
    "purchaseDate" DATE,
    "lastServiceDate" DATE,
    "nextServiceDate" DATE,
    "status" TEXT NOT NULL DEFAULT 'WORKING',
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CareLog" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "shedId" UUID,
    "hatcheryId" UUID,
    "type" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "subject" TEXT NOT NULL,
    "doneBy" TEXT,
    "checklist" JSONB,
    "passed" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "clientId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "CareLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShedReading" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "shedId" UUID NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "temperatureC" DOUBLE PRECISION,
    "humidityPct" DOUBLE PRECISION,
    "ammoniaPpm" DOUBLE PRECISION,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ShedReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeatherObservation" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "temperatureC" DOUBLE PRECISION,
    "feelsLikeC" DOUBLE PRECISION,
    "humidityPct" DOUBLE PRECISION,
    "rainMm" DOUBLE PRECISION,
    "windKph" DOUBLE PRECISION,
    "forecast" JSONB,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WeatherObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlertThreshold" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID,
    "metric" TEXT NOT NULL,
    "minValue" DOUBLE PRECISION,
    "maxValue" DOUBLE PRECISION,
    "severity" TEXT NOT NULL DEFAULT 'WARN',
    "approvedBy" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AlertThreshold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PoultryCategory" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameMr" TEXT,
    "nameHi" TEXT,
    "aliases" TEXT,
    "eggShellColour" TEXT NOT NULL DEFAULT 'NOT_APPLICABLE',
    "defaultStage" TEXT NOT NULL DEFAULT 'CHICK',
    "defaultSex" TEXT NOT NULL DEFAULT 'MIXED',
    "tracksEggs" BOOLEAN NOT NULL DEFAULT false,
    "tracksHatchingEggs" BOOLEAN NOT NULL DEFAULT false,
    "tracksSex" BOOLEAN NOT NULL DEFAULT false,
    "marketsByWeight" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PoultryCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Breed" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" UUID,
    "eggShellColour" TEXT NOT NULL DEFAULT 'NOT_APPLICABLE',
    "localAlias" TEXT,
    "manualSource" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Breed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BreedTarget" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "breedId" UUID NOT NULL,
    "ageDays" INTEGER NOT NULL,
    "metric" TEXT NOT NULL,
    "sex" TEXT NOT NULL DEFAULT 'MIXED',
    "value" DECIMAL(14,3) NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "BreedTarget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Batch" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "farmId" UUID NOT NULL,
    "shedId" UUID,
    "categoryId" UUID NOT NULL,
    "breedId" UUID,
    "supplierId" UUID,
    "purchaseOrderId" UUID,
    "sourceChickBatchId" UUID,
    "parentBatchId" UUID,
    "stage" TEXT NOT NULL,
    "sex" TEXT NOT NULL,
    "eggShellColour" TEXT NOT NULL,
    "hatchDate" DATE NOT NULL,
    "placementDate" DATE NOT NULL,
    "initialCount" INTEGER NOT NULL,
    "maleCount" INTEGER NOT NULL DEFAULT 0,
    "femaleCount" INTEGER NOT NULL DEFAULT 0,
    "liveCount" INTEGER NOT NULL DEFAULT 0,
    "liveMale" INTEGER NOT NULL DEFAULT 0,
    "liveFemale" INTEGER NOT NULL DEFAULT 0,
    "housedHens" INTEGER,
    "purchaseCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "feedProgramme" TEXT,
    "vetProgramme" TEXT,
    "targetWeightG" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "closedAt" TIMESTAMPTZ(3),
    "closeNote" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BirdMovement" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "type" TEXT NOT NULL,
    "sex" TEXT NOT NULL DEFAULT 'MIXED',
    "quantity" INTEGER NOT NULL,
    "refType" TEXT,
    "refId" TEXT,
    "reason" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BirdMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyRecord" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "ageDays" INTEGER NOT NULL,
    "openingBirds" INTEGER NOT NULL,
    "mortality" INTEGER NOT NULL DEFAULT 0,
    "mortalityMale" INTEGER,
    "mortalityFemale" INTEGER,
    "culls" INTEGER NOT NULL DEFAULT 0,
    "cullsMale" INTEGER,
    "cullsFemale" INTEGER,
    "mortalityReason" TEXT,
    "feedKg" DECIMAL(14,3),
    "feedMaleKg" DECIMAL(14,3),
    "feedFemaleKg" DECIMAL(14,3),
    "waterL" DECIMAL(14,3),
    "tempMinC" DOUBLE PRECISION,
    "tempMaxC" DOUBLE PRECISION,
    "humidityPct" DOUBLE PRECISION,
    "litter" TEXT,
    "health" TEXT,
    "remarks" TEXT,
    "source" TEXT NOT NULL DEFAULT 'FORM',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "DailyRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeightSample" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "sex" TEXT NOT NULL DEFAULT 'MIXED',
    "averageG" DECIMAL(14,3) NOT NULL,
    "sampleSize" INTEGER NOT NULL,
    "weightsG" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WeightSample_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EggCollection" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "total" INTEGER NOT NULL,
    "hatching" INTEGER NOT NULL DEFAULT 0,
    "floor" INTEGER NOT NULL DEFAULT 0,
    "dirty" INTEGER NOT NULL DEFAULT 0,
    "broken" INTEGER NOT NULL DEFAULT 0,
    "reject" INTEGER NOT NULL DEFAULT 0,
    "gradeLarge" INTEGER NOT NULL DEFAULT 0,
    "gradeMedium" INTEGER NOT NULL DEFAULT 0,
    "gradeSmall" INTEGER NOT NULL DEFAULT 0,
    "shellColour" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EggCollection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "farmId" UUID NOT NULL,
    "shedId" UUID,
    "hatcheryId" UUID,
    "userId" UUID,
    "managerId" UUID,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "emergencyContact" TEXT,
    "joiningDate" DATE NOT NULL,
    "position" TEXT NOT NULL,
    "department" TEXT,
    "employmentType" TEXT NOT NULL DEFAULT 'PERMANENT',
    "payBasis" TEXT NOT NULL DEFAULT 'MONTHLY',
    "payRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "overtimeRate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "monthlyAllowance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "annualLeaveDays" INTEGER NOT NULL DEFAULT 12,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shift" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftAssignment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "shiftId" UUID NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ShiftAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attendance" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "checkIn" TIMESTAMPTZ(3),
    "checkOut" TIMESTAMPTZ(3),
    "hours" DECIMAL(14,3),
    "overtimeHours" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "gpsConsent" BOOLEAN NOT NULL DEFAULT false,
    "approval" TEXT NOT NULL DEFAULT 'PENDING',
    "approvedById" UUID,
    "correctionReason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveRequest" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE NOT NULL,
    "days" DECIMAL(14,3) NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "decidedById" UUID,
    "decisionNote" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LeaveRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Holiday" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,
    "farmId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Holiday_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeAdvance" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "recovered" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EmployeeAdvance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payslip" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "month" TEXT NOT NULL,
    "basis" TEXT NOT NULL,
    "rate" DECIMAL(14,2) NOT NULL,
    "payableDays" DECIMAL(14,3) NOT NULL,
    "hours" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "basePay" DECIMAL(14,2) NOT NULL,
    "overtimePay" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "allowances" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "bonus" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "deductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "advanceRecovery" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netPay" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvedById" UUID,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Payslip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingRecord" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "topic" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "expiresOn" DATE,
    "trainer" TEXT,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TrainingRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "shedId" UUID,
    "batchId" UUID,
    "hatcheryId" UUID,
    "employeeId" UUID,
    "createdById" UUID,
    "titleKey" TEXT,
    "title" TEXT NOT NULL,
    "params" JSONB,
    "reason" TEXT,
    "instructions" TEXT,
    "sopCode" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "dueDate" DATE NOT NULL,
    "ageDays" INTEGER,
    "checklist" JSONB,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "completedAt" TIMESTAMPTZ(3),
    "completedById" UUID,
    "approvedById" UUID,
    "remarks" TEXT,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "dedupeKey" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReminderRule" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "categoryId" UUID,
    "employeeId" UUID,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "frequency" TEXT NOT NULL,
    "everyDays" INTEGER,
    "fromAgeDays" INTEGER,
    "toAgeDays" INTEGER,
    "startDate" DATE,
    "endDate" DATE,
    "sopCode" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ReminderRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "categories" TEXT,
    "contactName" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "gstin" TEXT,
    "paymentTerms" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "feedType" TEXT,
    "brand" TEXT,
    "manufacturer" TEXT,
    "supplierId" UUID,
    "unit" TEXT NOT NULL,
    "packSize" DECIMAL(14,3),
    "reorderLevel" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "issueRule" TEXT NOT NULL DEFAULT 'FEFO',
    "purchasePrice" DECIMAL(14,2),
    "storageInstructions" TEXT,
    "storageMinC" DOUBLE PRECISION,
    "storageMaxC" DOUBLE PRECISION,
    "specification" TEXT,
    "withdrawalDays" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLocation" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "hatcheryId" UUID,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'STORE',
    "minC" DOUBLE PRECISION,
    "maxC" DOUBLE PRECISION,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StockLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLot" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "supplierId" UUID,
    "lotNumber" TEXT NOT NULL,
    "manufacturedOn" DATE,
    "expiresOn" DATE,
    "unitCost" DECIMAL(14,4) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "statusReason" TEXT,
    "reviewedById" UUID,
    "reviewNote" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StockLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockBalance" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "lotId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "reserved" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StockBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "lotId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "batchId" UUID,
    "date" DATE NOT NULL,
    "type" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "unitCost" DECIMAL(14,4) NOT NULL,
    "refType" TEXT,
    "refId" TEXT,
    "reason" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseOrder" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "farmId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "orderDate" DATE NOT NULL,
    "expectedDate" DATE,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "approvedById" UUID,
    "approvedAt" TIMESTAMPTZ(3),
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseOrderLine" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "productId" UUID,
    "description" TEXT,
    "quantity" DECIMAL(14,3) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "receivedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "rejectedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PurchaseOrderLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoodsReceipt" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "farmId" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "invoiceNo" TEXT,
    "amount" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "qualityOk" BOOLEAN NOT NULL DEFAULT true,
    "arrivalTempC" DOUBLE PRECISION,
    "notes" TEXT,
    "receivedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "GoodsReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoodsReceiptLine" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "receiptId" UUID NOT NULL,
    "orderLineId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "lotId" UUID,
    "receivedQty" DECIMAL(14,3) NOT NULL,
    "rejectedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "GoodsReceiptLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TemperatureLog" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "temperatureC" DOUBLE PRECISION NOT NULL,
    "outOfRange" BOOLEAN NOT NULL,
    "action" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TemperatureLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HealthProgrammeItem" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "categoryId" UUID,
    "breedId" UUID,
    "farmId" UUID,
    "ageDays" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'VACCINE',
    "productId" UUID,
    "route" TEXT,
    "sourceProtocol" TEXT NOT NULL,
    "instructions" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "authorizedById" UUID,
    "authorizedByName" TEXT,
    "authorizedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "HealthProgrammeItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HealthAdministration" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "lotId" UUID NOT NULL,
    "programmeItemId" UUID,
    "kind" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "birdsTreated" INTEGER NOT NULL,
    "route" TEXT,
    "authorizedBy" TEXT NOT NULL,
    "administeredBy" TEXT,
    "withdrawalUntil" DATE,
    "remarks" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "HealthAdministration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HealthObservation" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "signs" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'LOW',
    "affectedCount" INTEGER,
    "vetRequired" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "outcome" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "HealthObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Hatchery" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "location" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Hatchery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HatcheryMachine" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "hatcheryId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'WORKING',
    "lastCalibrated" DATE,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "HatcheryMachine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EggLot" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "farmId" UUID NOT NULL,
    "hatcheryId" UUID NOT NULL,
    "sourceBatchId" UUID,
    "supplierId" UUID,
    "breedId" UUID,
    "collectionDate" DATE NOT NULL,
    "receivedDate" DATE NOT NULL,
    "received" INTEGER NOT NULL,
    "clean" INTEGER NOT NULL,
    "dirty" INTEGER NOT NULL DEFAULT 0,
    "damaged" INTEGER NOT NULL DEFAULT 0,
    "rejected" INTEGER NOT NULL DEFAULT 0,
    "available" INTEGER NOT NULL,
    "storageRoom" TEXT,
    "storageTempC" DOUBLE PRECISION,
    "storageHumidityPct" DOUBLE PRECISION,
    "shellColour" TEXT,
    "unitCost" DECIMAL(14,4) NOT NULL DEFAULT 0,
    "inspection" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EggLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EggMovement" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "eggLotId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "type" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "refType" TEXT,
    "refId" TEXT,
    "reason" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EggMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncubationBatch" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "farmId" UUID NOT NULL,
    "hatcheryId" UUID NOT NULL,
    "setterId" UUID NOT NULL,
    "hatcherId" UUID,
    "setDate" DATE NOT NULL,
    "expectedHatchDate" DATE NOT NULL,
    "eggsSet" INTEGER NOT NULL,
    "programme" TEXT NOT NULL,
    "programmeSource" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SETTING',
    "operator" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "IncubationBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncubationEgg" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "incubationId" UUID NOT NULL,
    "eggLotId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "IncubationEgg_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncubationReading" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "incubationId" UUID NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "temperatureC" DOUBLE PRECISION,
    "humidityPct" DOUBLE PRECISION,
    "turned" BOOLEAN NOT NULL DEFAULT false,
    "ventilation" TEXT,
    "note" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "IncubationReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Candling" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "incubationId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "checked" INTEGER NOT NULL,
    "fertile" INTEGER NOT NULL,
    "clear" INTEGER NOT NULL,
    "deadEmbryos" INTEGER NOT NULL,
    "removed" INTEGER NOT NULL,
    "operator" TEXT,
    "remarks" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Candling_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HatcherTransfer" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "incubationId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "setterId" UUID NOT NULL,
    "hatcherId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "checklist" JSONB,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "HatcherTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HatchResult" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "incubationId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "hatched" INTEGER NOT NULL,
    "unhatched" INTEGER NOT NULL,
    "deadChicks" INTEGER NOT NULL DEFAULT 0,
    "weakChicks" INTEGER NOT NULL DEFAULT 0,
    "rejectChicks" INTEGER NOT NULL DEFAULT 0,
    "goodChicks" INTEGER NOT NULL,
    "remarks" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "HatchResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChickBatch" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "farmId" UUID NOT NULL,
    "hatcheryId" UUID NOT NULL,
    "incubationId" UUID NOT NULL,
    "breedId" UUID,
    "hatchDate" DATE NOT NULL,
    "quantity" INTEGER NOT NULL,
    "available" INTEGER NOT NULL,
    "sex" TEXT NOT NULL DEFAULT 'MIXED',
    "sampleWeightG" DECIMAL(14,3),
    "quality" TEXT,
    "vaccination" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ChickBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "gstin" TEXT,
    "creditLimit" DECIMAL(14,2),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "capacity" TEXT,
    "driverId" UUID,
    "insuranceExpiry" DATE,
    "permitExpiry" DATE,
    "lastServiceDate" DATE,
    "lastDisinfectedAt" TIMESTAMPTZ(3),
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sale" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "farmId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "batchId" UUID,
    "chickBatchId" UUID,
    "eggLotId" UUID,
    "type" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "weightKg" DECIMAL(14,3),
    "pricePer" TEXT NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "subtotal" DECIMAL(14,2) NOT NULL,
    "taxRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tax" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL,
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Delivery" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "farmId" UUID NOT NULL,
    "direction" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "saleId" UUID,
    "customerId" UUID,
    "supplierId" UUID,
    "batchId" UUID,
    "chickBatchId" UUID,
    "vehicleId" UUID,
    "driverId" UUID,
    "source" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "contactPhone" TEXT,
    "quantity" DECIMAL(14,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "boxes" INTEGER,
    "plannedDispatch" DATE NOT NULL,
    "plannedArrival" DATE,
    "dispatchedAt" TIMESTAMPTZ(3),
    "arrivedAt" TIMESTAMPTZ(3),
    "transportCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "receivedQty" DECIMAL(14,3),
    "rejectedQty" DECIMAL(14,3),
    "deadOnArrival" INTEGER,
    "discrepancyNote" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryEvent" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "deliveryId" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "note" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProofOfDelivery" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "deliveryId" UUID NOT NULL,
    "receiverName" TEXT NOT NULL,
    "signature" TEXT,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "deliveredQty" DECIMAL(14,3) NOT NULL,
    "rejectedQty" DECIMAL(14,3) NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProofOfDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "direction" TEXT NOT NULL,
    "saleId" UUID,
    "receiptId" UUID,
    "payslipId" UUID,
    "date" DATE NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "method" TEXT NOT NULL,
    "reference" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "batchId" UUID,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "description" TEXT,
    "refType" TEXT,
    "refId" TEXT,
    "reversalOf" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "farmId" UUID,
    "severity" TEXT NOT NULL DEFAULT 'INFO',
    "titleKey" TEXT NOT NULL,
    "params" JSONB,
    "link" TEXT,
    "dedupeKey" TEXT NOT NULL,
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationDelivery" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "notificationId" UUID NOT NULL,
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "sentAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "NotificationDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiConversation" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "farmId" UUID,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AiConversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiMessage" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "facts" JSONB,
    "provider" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiRecommendation" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "batchId" UUID,
    "messageId" UUID,
    "summary" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "decidedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AiRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SopDocument" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "body" JSONB NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'SOP',
    "source" TEXT NOT NULL,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMPTZ(3),
    "status" TEXT NOT NULL DEFAULT 'PUBLISHED',
    "searchText" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SopDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SopCompletion" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "checklist" JSONB,
    "doneBy" TEXT,
    "userId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SopCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordReset_tokenHash_key" ON "PasswordReset"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessUnit_tenantId_id_key" ON "BusinessUnit"("tenantId", "id");

-- CreateIndex
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_tenantId_id_key" ON "Membership"("tenantId", "id");

-- CreateIndex
CREATE INDEX "AuditLog_tenantId_entity_entityId_idx" ON "AuditLog"("tenantId", "entity", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_tenantId_createdAt_idx" ON "AuditLog"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuditLog_tenantId_id_key" ON "AuditLog"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "IdempotencyKey_tenantId_id_key" ON "IdempotencyKey"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "IdempotencyKey_tenantId_key_key" ON "IdempotencyKey"("tenantId", "key");

-- CreateIndex
CREATE INDEX "Attachment_tenantId_entity_entityId_idx" ON "Attachment"("tenantId", "entity", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "Attachment_tenantId_id_key" ON "Attachment"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Farm_tenantId_id_key" ON "Farm"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Farm_tenantId_name_key" ON "Farm"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Shed_tenantId_id_key" ON "Shed"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Shed_tenantId_farmId_code_key" ON "Shed"("tenantId", "farmId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_tenantId_id_key" ON "Equipment"("tenantId", "id");

-- CreateIndex
CREATE INDEX "CareLog_tenantId_farmId_date_idx" ON "CareLog"("tenantId", "farmId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "CareLog_tenantId_id_key" ON "CareLog"("tenantId", "id");

-- CreateIndex
CREATE INDEX "ShedReading_tenantId_shedId_at_idx" ON "ShedReading"("tenantId", "shedId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "ShedReading_tenantId_id_key" ON "ShedReading"("tenantId", "id");

-- CreateIndex
CREATE INDEX "WeatherObservation_tenantId_farmId_at_idx" ON "WeatherObservation"("tenantId", "farmId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "WeatherObservation_tenantId_id_key" ON "WeatherObservation"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AlertThreshold_tenantId_id_key" ON "AlertThreshold"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PoultryCategory_tenantId_id_key" ON "PoultryCategory"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PoultryCategory_tenantId_code_key" ON "PoultryCategory"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Breed_tenantId_id_key" ON "Breed"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Breed_tenantId_name_key" ON "Breed"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "BreedTarget_tenantId_id_key" ON "BreedTarget"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "BreedTarget_tenantId_breedId_ageDays_metric_sex_key" ON "BreedTarget"("tenantId", "breedId", "ageDays", "metric", "sex");

-- CreateIndex
CREATE INDEX "Batch_tenantId_farmId_status_idx" ON "Batch"("tenantId", "farmId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Batch_tenantId_id_key" ON "Batch"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Batch_tenantId_code_key" ON "Batch"("tenantId", "code");

-- CreateIndex
CREATE INDEX "BirdMovement_tenantId_batchId_date_idx" ON "BirdMovement"("tenantId", "batchId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "BirdMovement_tenantId_id_key" ON "BirdMovement"("tenantId", "id");

-- CreateIndex
CREATE INDEX "DailyRecord_tenantId_farmId_date_idx" ON "DailyRecord"("tenantId", "farmId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyRecord_tenantId_id_key" ON "DailyRecord"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "DailyRecord_tenantId_batchId_date_key" ON "DailyRecord"("tenantId", "batchId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "WeightSample_tenantId_id_key" ON "WeightSample"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "WeightSample_tenantId_batchId_date_sex_key" ON "WeightSample"("tenantId", "batchId", "date", "sex");

-- CreateIndex
CREATE UNIQUE INDEX "EggCollection_tenantId_id_key" ON "EggCollection"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "EggCollection_tenantId_batchId_date_key" ON "EggCollection"("tenantId", "batchId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_tenantId_id_key" ON "Employee"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_tenantId_code_key" ON "Employee"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Shift_tenantId_id_key" ON "Shift"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ShiftAssignment_tenantId_id_key" ON "ShiftAssignment"("tenantId", "id");

-- CreateIndex
CREATE INDEX "Attendance_tenantId_farmId_date_idx" ON "Attendance"("tenantId", "farmId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_tenantId_id_key" ON "Attendance"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_tenantId_employeeId_date_key" ON "Attendance"("tenantId", "employeeId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveRequest_tenantId_id_key" ON "LeaveRequest"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Holiday_tenantId_id_key" ON "Holiday"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeAdvance_tenantId_id_key" ON "EmployeeAdvance"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Payslip_tenantId_id_key" ON "Payslip"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Payslip_tenantId_employeeId_month_key" ON "Payslip"("tenantId", "employeeId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingRecord_tenantId_id_key" ON "TrainingRecord"("tenantId", "id");

-- CreateIndex
CREATE INDEX "Task_tenantId_farmId_dueDate_status_idx" ON "Task"("tenantId", "farmId", "dueDate", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Task_tenantId_id_key" ON "Task"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Task_tenantId_dedupeKey_key" ON "Task"("tenantId", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderRule_tenantId_id_key" ON "ReminderRule"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_tenantId_id_key" ON "Supplier"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_tenantId_name_key" ON "Supplier"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Product_tenantId_id_key" ON "Product"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Product_tenantId_code_key" ON "Product"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "StockLocation_tenantId_id_key" ON "StockLocation"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "StockLocation_tenantId_farmId_name_key" ON "StockLocation"("tenantId", "farmId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "StockLot_tenantId_id_key" ON "StockLot"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "StockLot_tenantId_productId_lotNumber_key" ON "StockLot"("tenantId", "productId", "lotNumber");

-- CreateIndex
CREATE INDEX "StockBalance_tenantId_productId_idx" ON "StockBalance"("tenantId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "StockBalance_tenantId_id_key" ON "StockBalance"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "StockBalance_tenantId_lotId_locationId_key" ON "StockBalance"("tenantId", "lotId", "locationId");

-- CreateIndex
CREATE INDEX "StockMovement_tenantId_productId_date_idx" ON "StockMovement"("tenantId", "productId", "date");

-- CreateIndex
CREATE INDEX "StockMovement_tenantId_batchId_idx" ON "StockMovement"("tenantId", "batchId");

-- CreateIndex
CREATE UNIQUE INDEX "StockMovement_tenantId_id_key" ON "StockMovement"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrder_tenantId_id_key" ON "PurchaseOrder"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrder_tenantId_code_key" ON "PurchaseOrder"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrderLine_tenantId_id_key" ON "PurchaseOrderLine"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceipt_tenantId_id_key" ON "GoodsReceipt"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceipt_tenantId_code_key" ON "GoodsReceipt"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceiptLine_tenantId_id_key" ON "GoodsReceiptLine"("tenantId", "id");

-- CreateIndex
CREATE INDEX "TemperatureLog_tenantId_locationId_at_idx" ON "TemperatureLog"("tenantId", "locationId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "TemperatureLog_tenantId_id_key" ON "TemperatureLog"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "HealthProgrammeItem_tenantId_id_key" ON "HealthProgrammeItem"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "HealthAdministration_tenantId_id_key" ON "HealthAdministration"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "HealthObservation_tenantId_id_key" ON "HealthObservation"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Hatchery_tenantId_id_key" ON "Hatchery"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Hatchery_tenantId_name_key" ON "Hatchery"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "HatcheryMachine_tenantId_id_key" ON "HatcheryMachine"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "HatcheryMachine_tenantId_hatcheryId_code_key" ON "HatcheryMachine"("tenantId", "hatcheryId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "EggLot_tenantId_id_key" ON "EggLot"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "EggLot_tenantId_code_key" ON "EggLot"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "EggMovement_tenantId_id_key" ON "EggMovement"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "IncubationBatch_tenantId_id_key" ON "IncubationBatch"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "IncubationBatch_tenantId_code_key" ON "IncubationBatch"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "IncubationEgg_tenantId_id_key" ON "IncubationEgg"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "IncubationEgg_tenantId_incubationId_eggLotId_key" ON "IncubationEgg"("tenantId", "incubationId", "eggLotId");

-- CreateIndex
CREATE UNIQUE INDEX "IncubationReading_tenantId_id_key" ON "IncubationReading"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Candling_tenantId_id_key" ON "Candling"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "HatcherTransfer_tenantId_id_key" ON "HatcherTransfer"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "HatchResult_tenantId_id_key" ON "HatchResult"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "HatchResult_tenantId_incubationId_key" ON "HatchResult"("tenantId", "incubationId");

-- CreateIndex
CREATE UNIQUE INDEX "ChickBatch_tenantId_id_key" ON "ChickBatch"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ChickBatch_tenantId_code_key" ON "ChickBatch"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_tenantId_id_key" ON "Customer"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_tenantId_name_key" ON "Customer"("tenantId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_tenantId_id_key" ON "Vehicle"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_tenantId_number_key" ON "Vehicle"("tenantId", "number");

-- CreateIndex
CREATE INDEX "Sale_tenantId_farmId_date_idx" ON "Sale"("tenantId", "farmId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Sale_tenantId_id_key" ON "Sale"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Sale_tenantId_code_key" ON "Sale"("tenantId", "code");

-- CreateIndex
CREATE INDEX "Delivery_tenantId_farmId_status_idx" ON "Delivery"("tenantId", "farmId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_tenantId_id_key" ON "Delivery"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_tenantId_code_key" ON "Delivery"("tenantId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryEvent_tenantId_id_key" ON "DeliveryEvent"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ProofOfDelivery_tenantId_id_key" ON "ProofOfDelivery"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ProofOfDelivery_tenantId_deliveryId_key" ON "ProofOfDelivery"("tenantId", "deliveryId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_tenantId_id_key" ON "Payment"("tenantId", "id");

-- CreateIndex
CREATE INDEX "LedgerEntry_tenantId_farmId_date_idx" ON "LedgerEntry"("tenantId", "farmId", "date");

-- CreateIndex
CREATE INDEX "LedgerEntry_tenantId_batchId_idx" ON "LedgerEntry"("tenantId", "batchId");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_tenantId_id_key" ON "LedgerEntry"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_tenantId_id_key" ON "Notification"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_tenantId_userId_dedupeKey_key" ON "Notification"("tenantId", "userId", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationDelivery_tenantId_id_key" ON "NotificationDelivery"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationDelivery_tenantId_notificationId_channel_key" ON "NotificationDelivery"("tenantId", "notificationId", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_tenantId_id_key" ON "PushSubscription"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_tenantId_endpoint_key" ON "PushSubscription"("tenantId", "endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "AiConversation_tenantId_id_key" ON "AiConversation"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AiMessage_tenantId_id_key" ON "AiMessage"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AiRecommendation_tenantId_id_key" ON "AiRecommendation"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "SopDocument_tenantId_id_key" ON "SopDocument"("tenantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "SopDocument_tenantId_code_locale_key" ON "SopDocument"("tenantId", "code", "locale");

-- CreateIndex
CREATE UNIQUE INDEX "SopCompletion_tenantId_id_key" ON "SopCompletion"("tenantId", "id");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordReset" ADD CONSTRAINT "PasswordReset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Farm" ADD CONSTRAINT "Farm_tenantId_businessUnitId_fkey" FOREIGN KEY ("tenantId", "businessUnitId") REFERENCES "BusinessUnit"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shed" ADD CONSTRAINT "Shed_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_tenantId_shedId_fkey" FOREIGN KEY ("tenantId", "shedId") REFERENCES "Shed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareLog" ADD CONSTRAINT "CareLog_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareLog" ADD CONSTRAINT "CareLog_tenantId_shedId_fkey" FOREIGN KEY ("tenantId", "shedId") REFERENCES "Shed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CareLog" ADD CONSTRAINT "CareLog_tenantId_hatcheryId_fkey" FOREIGN KEY ("tenantId", "hatcheryId") REFERENCES "Hatchery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShedReading" ADD CONSTRAINT "ShedReading_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShedReading" ADD CONSTRAINT "ShedReading_tenantId_shedId_fkey" FOREIGN KEY ("tenantId", "shedId") REFERENCES "Shed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeatherObservation" ADD CONSTRAINT "WeatherObservation_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertThreshold" ADD CONSTRAINT "AlertThreshold_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Breed" ADD CONSTRAINT "Breed_tenantId_categoryId_fkey" FOREIGN KEY ("tenantId", "categoryId") REFERENCES "PoultryCategory"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BreedTarget" ADD CONSTRAINT "BreedTarget_tenantId_breedId_fkey" FOREIGN KEY ("tenantId", "breedId") REFERENCES "Breed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_tenantId_shedId_fkey" FOREIGN KEY ("tenantId", "shedId") REFERENCES "Shed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_tenantId_categoryId_fkey" FOREIGN KEY ("tenantId", "categoryId") REFERENCES "PoultryCategory"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_tenantId_breedId_fkey" FOREIGN KEY ("tenantId", "breedId") REFERENCES "Breed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_tenantId_supplierId_fkey" FOREIGN KEY ("tenantId", "supplierId") REFERENCES "Supplier"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_tenantId_purchaseOrderId_fkey" FOREIGN KEY ("tenantId", "purchaseOrderId") REFERENCES "PurchaseOrder"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_tenantId_sourceChickBatchId_fkey" FOREIGN KEY ("tenantId", "sourceChickBatchId") REFERENCES "ChickBatch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Batch" ADD CONSTRAINT "Batch_tenantId_parentBatchId_fkey" FOREIGN KEY ("tenantId", "parentBatchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BirdMovement" ADD CONSTRAINT "BirdMovement_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BirdMovement" ADD CONSTRAINT "BirdMovement_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyRecord" ADD CONSTRAINT "DailyRecord_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyRecord" ADD CONSTRAINT "DailyRecord_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeightSample" ADD CONSTRAINT "WeightSample_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeightSample" ADD CONSTRAINT "WeightSample_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EggCollection" ADD CONSTRAINT "EggCollection_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EggCollection" ADD CONSTRAINT "EggCollection_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_tenantId_shedId_fkey" FOREIGN KEY ("tenantId", "shedId") REFERENCES "Shed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_tenantId_hatcheryId_fkey" FOREIGN KEY ("tenantId", "hatcheryId") REFERENCES "Hatchery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_tenantId_managerId_fkey" FOREIGN KEY ("tenantId", "managerId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_tenantId_employeeId_fkey" FOREIGN KEY ("tenantId", "employeeId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_tenantId_shiftId_fkey" FOREIGN KEY ("tenantId", "shiftId") REFERENCES "Shift"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_tenantId_employeeId_fkey" FOREIGN KEY ("tenantId", "employeeId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_tenantId_employeeId_fkey" FOREIGN KEY ("tenantId", "employeeId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Holiday" ADD CONSTRAINT "Holiday_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeAdvance" ADD CONSTRAINT "EmployeeAdvance_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeAdvance" ADD CONSTRAINT "EmployeeAdvance_tenantId_employeeId_fkey" FOREIGN KEY ("tenantId", "employeeId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payslip" ADD CONSTRAINT "Payslip_tenantId_employeeId_fkey" FOREIGN KEY ("tenantId", "employeeId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingRecord" ADD CONSTRAINT "TrainingRecord_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingRecord" ADD CONSTRAINT "TrainingRecord_tenantId_employeeId_fkey" FOREIGN KEY ("tenantId", "employeeId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_tenantId_shedId_fkey" FOREIGN KEY ("tenantId", "shedId") REFERENCES "Shed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_tenantId_hatcheryId_fkey" FOREIGN KEY ("tenantId", "hatcheryId") REFERENCES "Hatchery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_tenantId_employeeId_fkey" FOREIGN KEY ("tenantId", "employeeId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderRule" ADD CONSTRAINT "ReminderRule_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderRule" ADD CONSTRAINT "ReminderRule_tenantId_categoryId_fkey" FOREIGN KEY ("tenantId", "categoryId") REFERENCES "PoultryCategory"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderRule" ADD CONSTRAINT "ReminderRule_tenantId_employeeId_fkey" FOREIGN KEY ("tenantId", "employeeId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_tenantId_supplierId_fkey" FOREIGN KEY ("tenantId", "supplierId") REFERENCES "Supplier"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLocation" ADD CONSTRAINT "StockLocation_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLocation" ADD CONSTRAINT "StockLocation_tenantId_hatcheryId_fkey" FOREIGN KEY ("tenantId", "hatcheryId") REFERENCES "Hatchery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_tenantId_productId_fkey" FOREIGN KEY ("tenantId", "productId") REFERENCES "Product"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockLot" ADD CONSTRAINT "StockLot_tenantId_supplierId_fkey" FOREIGN KEY ("tenantId", "supplierId") REFERENCES "Supplier"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockBalance" ADD CONSTRAINT "StockBalance_tenantId_lotId_fkey" FOREIGN KEY ("tenantId", "lotId") REFERENCES "StockLot"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockBalance" ADD CONSTRAINT "StockBalance_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "StockLocation"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockBalance" ADD CONSTRAINT "StockBalance_tenantId_productId_fkey" FOREIGN KEY ("tenantId", "productId") REFERENCES "Product"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_tenantId_lotId_fkey" FOREIGN KEY ("tenantId", "lotId") REFERENCES "StockLot"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "StockLocation"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_tenantId_productId_fkey" FOREIGN KEY ("tenantId", "productId") REFERENCES "Product"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_tenantId_supplierId_fkey" FOREIGN KEY ("tenantId", "supplierId") REFERENCES "Supplier"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_tenantId_orderId_fkey" FOREIGN KEY ("tenantId", "orderId") REFERENCES "PurchaseOrder"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrderLine" ADD CONSTRAINT "PurchaseOrderLine_tenantId_productId_fkey" FOREIGN KEY ("tenantId", "productId") REFERENCES "Product"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_tenantId_orderId_fkey" FOREIGN KEY ("tenantId", "orderId") REFERENCES "PurchaseOrder"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_tenantId_supplierId_fkey" FOREIGN KEY ("tenantId", "supplierId") REFERENCES "Supplier"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "StockLocation"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceiptLine" ADD CONSTRAINT "GoodsReceiptLine_tenantId_receiptId_fkey" FOREIGN KEY ("tenantId", "receiptId") REFERENCES "GoodsReceipt"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceiptLine" ADD CONSTRAINT "GoodsReceiptLine_tenantId_orderLineId_fkey" FOREIGN KEY ("tenantId", "orderLineId") REFERENCES "PurchaseOrderLine"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceiptLine" ADD CONSTRAINT "GoodsReceiptLine_tenantId_productId_fkey" FOREIGN KEY ("tenantId", "productId") REFERENCES "Product"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceiptLine" ADD CONSTRAINT "GoodsReceiptLine_tenantId_lotId_fkey" FOREIGN KEY ("tenantId", "lotId") REFERENCES "StockLot"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemperatureLog" ADD CONSTRAINT "TemperatureLog_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TemperatureLog" ADD CONSTRAINT "TemperatureLog_tenantId_locationId_fkey" FOREIGN KEY ("tenantId", "locationId") REFERENCES "StockLocation"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthProgrammeItem" ADD CONSTRAINT "HealthProgrammeItem_tenantId_categoryId_fkey" FOREIGN KEY ("tenantId", "categoryId") REFERENCES "PoultryCategory"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthProgrammeItem" ADD CONSTRAINT "HealthProgrammeItem_tenantId_breedId_fkey" FOREIGN KEY ("tenantId", "breedId") REFERENCES "Breed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthProgrammeItem" ADD CONSTRAINT "HealthProgrammeItem_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthProgrammeItem" ADD CONSTRAINT "HealthProgrammeItem_tenantId_productId_fkey" FOREIGN KEY ("tenantId", "productId") REFERENCES "Product"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthAdministration" ADD CONSTRAINT "HealthAdministration_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthAdministration" ADD CONSTRAINT "HealthAdministration_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthAdministration" ADD CONSTRAINT "HealthAdministration_tenantId_productId_fkey" FOREIGN KEY ("tenantId", "productId") REFERENCES "Product"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthAdministration" ADD CONSTRAINT "HealthAdministration_tenantId_lotId_fkey" FOREIGN KEY ("tenantId", "lotId") REFERENCES "StockLot"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthAdministration" ADD CONSTRAINT "HealthAdministration_tenantId_programmeItemId_fkey" FOREIGN KEY ("tenantId", "programmeItemId") REFERENCES "HealthProgrammeItem"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthObservation" ADD CONSTRAINT "HealthObservation_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HealthObservation" ADD CONSTRAINT "HealthObservation_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hatchery" ADD CONSTRAINT "Hatchery_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HatcheryMachine" ADD CONSTRAINT "HatcheryMachine_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HatcheryMachine" ADD CONSTRAINT "HatcheryMachine_tenantId_hatcheryId_fkey" FOREIGN KEY ("tenantId", "hatcheryId") REFERENCES "Hatchery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EggLot" ADD CONSTRAINT "EggLot_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EggLot" ADD CONSTRAINT "EggLot_tenantId_hatcheryId_fkey" FOREIGN KEY ("tenantId", "hatcheryId") REFERENCES "Hatchery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EggLot" ADD CONSTRAINT "EggLot_tenantId_sourceBatchId_fkey" FOREIGN KEY ("tenantId", "sourceBatchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EggLot" ADD CONSTRAINT "EggLot_tenantId_supplierId_fkey" FOREIGN KEY ("tenantId", "supplierId") REFERENCES "Supplier"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EggLot" ADD CONSTRAINT "EggLot_tenantId_breedId_fkey" FOREIGN KEY ("tenantId", "breedId") REFERENCES "Breed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EggMovement" ADD CONSTRAINT "EggMovement_tenantId_eggLotId_fkey" FOREIGN KEY ("tenantId", "eggLotId") REFERENCES "EggLot"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncubationBatch" ADD CONSTRAINT "IncubationBatch_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncubationBatch" ADD CONSTRAINT "IncubationBatch_tenantId_hatcheryId_fkey" FOREIGN KEY ("tenantId", "hatcheryId") REFERENCES "Hatchery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncubationBatch" ADD CONSTRAINT "IncubationBatch_tenantId_setterId_fkey" FOREIGN KEY ("tenantId", "setterId") REFERENCES "HatcheryMachine"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncubationBatch" ADD CONSTRAINT "IncubationBatch_tenantId_hatcherId_fkey" FOREIGN KEY ("tenantId", "hatcherId") REFERENCES "HatcheryMachine"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncubationEgg" ADD CONSTRAINT "IncubationEgg_tenantId_incubationId_fkey" FOREIGN KEY ("tenantId", "incubationId") REFERENCES "IncubationBatch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncubationEgg" ADD CONSTRAINT "IncubationEgg_tenantId_eggLotId_fkey" FOREIGN KEY ("tenantId", "eggLotId") REFERENCES "EggLot"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncubationReading" ADD CONSTRAINT "IncubationReading_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncubationReading" ADD CONSTRAINT "IncubationReading_tenantId_incubationId_fkey" FOREIGN KEY ("tenantId", "incubationId") REFERENCES "IncubationBatch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Candling" ADD CONSTRAINT "Candling_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Candling" ADD CONSTRAINT "Candling_tenantId_incubationId_fkey" FOREIGN KEY ("tenantId", "incubationId") REFERENCES "IncubationBatch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HatcherTransfer" ADD CONSTRAINT "HatcherTransfer_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HatcherTransfer" ADD CONSTRAINT "HatcherTransfer_tenantId_incubationId_fkey" FOREIGN KEY ("tenantId", "incubationId") REFERENCES "IncubationBatch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HatcherTransfer" ADD CONSTRAINT "HatcherTransfer_tenantId_setterId_fkey" FOREIGN KEY ("tenantId", "setterId") REFERENCES "HatcheryMachine"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HatcherTransfer" ADD CONSTRAINT "HatcherTransfer_tenantId_hatcherId_fkey" FOREIGN KEY ("tenantId", "hatcherId") REFERENCES "HatcheryMachine"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HatchResult" ADD CONSTRAINT "HatchResult_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HatchResult" ADD CONSTRAINT "HatchResult_tenantId_incubationId_fkey" FOREIGN KEY ("tenantId", "incubationId") REFERENCES "IncubationBatch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChickBatch" ADD CONSTRAINT "ChickBatch_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChickBatch" ADD CONSTRAINT "ChickBatch_tenantId_hatcheryId_fkey" FOREIGN KEY ("tenantId", "hatcheryId") REFERENCES "Hatchery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChickBatch" ADD CONSTRAINT "ChickBatch_tenantId_incubationId_fkey" FOREIGN KEY ("tenantId", "incubationId") REFERENCES "IncubationBatch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChickBatch" ADD CONSTRAINT "ChickBatch_tenantId_breedId_fkey" FOREIGN KEY ("tenantId", "breedId") REFERENCES "Breed"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vehicle" ADD CONSTRAINT "Vehicle_tenantId_driverId_fkey" FOREIGN KEY ("tenantId", "driverId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_tenantId_customerId_fkey" FOREIGN KEY ("tenantId", "customerId") REFERENCES "Customer"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_tenantId_chickBatchId_fkey" FOREIGN KEY ("tenantId", "chickBatchId") REFERENCES "ChickBatch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_tenantId_eggLotId_fkey" FOREIGN KEY ("tenantId", "eggLotId") REFERENCES "EggLot"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_tenantId_saleId_fkey" FOREIGN KEY ("tenantId", "saleId") REFERENCES "Sale"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_tenantId_customerId_fkey" FOREIGN KEY ("tenantId", "customerId") REFERENCES "Customer"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_tenantId_supplierId_fkey" FOREIGN KEY ("tenantId", "supplierId") REFERENCES "Supplier"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_tenantId_chickBatchId_fkey" FOREIGN KEY ("tenantId", "chickBatchId") REFERENCES "ChickBatch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_tenantId_vehicleId_fkey" FOREIGN KEY ("tenantId", "vehicleId") REFERENCES "Vehicle"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_tenantId_driverId_fkey" FOREIGN KEY ("tenantId", "driverId") REFERENCES "Employee"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryEvent" ADD CONSTRAINT "DeliveryEvent_tenantId_deliveryId_fkey" FOREIGN KEY ("tenantId", "deliveryId") REFERENCES "Delivery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofOfDelivery" ADD CONSTRAINT "ProofOfDelivery_tenantId_deliveryId_fkey" FOREIGN KEY ("tenantId", "deliveryId") REFERENCES "Delivery"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_tenantId_saleId_fkey" FOREIGN KEY ("tenantId", "saleId") REFERENCES "Sale"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_tenantId_receiptId_fkey" FOREIGN KEY ("tenantId", "receiptId") REFERENCES "GoodsReceipt"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_tenantId_payslipId_fkey" FOREIGN KEY ("tenantId", "payslipId") REFERENCES "Payslip"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationDelivery" ADD CONSTRAINT "NotificationDelivery_tenantId_notificationId_fkey" FOREIGN KEY ("tenantId", "notificationId") REFERENCES "Notification"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiConversation" ADD CONSTRAINT "AiConversation_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiMessage" ADD CONSTRAINT "AiMessage_tenantId_conversationId_fkey" FOREIGN KEY ("tenantId", "conversationId") REFERENCES "AiConversation"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiRecommendation" ADD CONSTRAINT "AiRecommendation_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiRecommendation" ADD CONSTRAINT "AiRecommendation_tenantId_batchId_fkey" FOREIGN KEY ("tenantId", "batchId") REFERENCES "Batch"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiRecommendation" ADD CONSTRAINT "AiRecommendation_tenantId_messageId_fkey" FOREIGN KEY ("tenantId", "messageId") REFERENCES "AiMessage"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SopCompletion" ADD CONSTRAINT "SopCompletion_tenantId_farmId_fkey" FOREIGN KEY ("tenantId", "farmId") REFERENCES "Farm"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
