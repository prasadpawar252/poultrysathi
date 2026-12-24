# Entity relationship diagrams

Generated from `apps/api/prisma/schema.prisma` by `node scripts/docs.mjs`. Every table except accounts also belongs to a Tenant (one business); those lines are left out so the drawings stay readable.

## Accounts and safety

```mermaid
erDiagram
  User ||--o{ Session : "user"
  User ||--o{ PasswordReset : "user"
  User ||--o{ Membership : "user"
  Farm |o--o{ Membership : "farm"
  Tenant {
    String id PK
    String name
    String currency
    String timezone
    String locale
    Json settings
    Boolean isDemo
  }
  User {
    String id PK
    String name
    String email
    String phone
    String passwordHash
    String locale
    String uiMode
    Boolean isSuperAdmin
    Int failedLogins
    DateTime lockedUntil
  }
  Session {
    String id PK
    String userId FK
    String refreshHash
    DateTime expiresAt
    DateTime revokedAt
    String userAgent
    DateTime lastUsedAt
  }
  PasswordReset {
    String id PK
    String userId FK
    String tokenHash
    DateTime expiresAt
    DateTime usedAt
  }
  BusinessUnit {
    String id PK
    String name
    String notes
  }
  Membership {
    String id PK
    String userId FK
    String farmId FK
    String role
    Boolean active
  }
  AuditLog {
    String id PK
    String userId FK
    String action
    String entity
    String entityId FK
    Json before
    Json after
    String reason
  }
  IdempotencyKey {
    String id PK
    String key
    String userId FK
    String route
    Json response
  }
  Attachment {
    String id PK
    String entity
    String entityId FK
    String fileName
    String mime
    Int size
    String storageKey
    String uploadedById FK
    String category
  }
```

## Farms and sheds

```mermaid
erDiagram
  BusinessUnit |o--o{ Farm : "businessUnit"
  Farm ||--o{ Shed : "farm"
  Farm ||--o{ Equipment : "farm"
  Shed |o--o{ Equipment : "shed"
  Farm ||--o{ CareLog : "farm"
  Shed |o--o{ CareLog : "shed"
  Hatchery |o--o{ CareLog : "hatchery"
  Farm ||--o{ ShedReading : "farm"
  Shed ||--o{ ShedReading : "shed"
  Farm ||--o{ WeatherObservation : "farm"
  Farm |o--o{ AlertThreshold : "farm"
  Farm {
    String id PK
    String name
    String businessUnitId FK
    String ownerName
    String phone
    String address
    String state
    String district
    String taluka
    String village
    String pinCode
    Float latitude
    Float longitude
    Int capacity
    String businessType
    String registrationNo
    String timezone
    String status
  }
  Shed {
    String id PK
    String farmId FK
    String code
    String name
    Decimal lengthM
    Decimal widthM
    Int capacity
    String ventilation
    String coolingSystem
    String heatingSystem
    Int feeders
    Int drinkers
    String waterSystem
    String status
  }
  Equipment {
    String id PK
    String farmId FK
    String shedId FK
    String name
    String type
    String serialNo
    DateTime purchaseDate
    DateTime lastServiceDate
    DateTime nextServiceDate
    String status
    String notes
  }
  CareLog {
    String id PK
    String farmId FK
    String shedId FK
    String hatcheryId FK
    String type
    DateTime date
    String subject
    String doneBy
    Json checklist
    Boolean passed
    String notes
  }
  ShedReading {
    String id PK
    String farmId FK
    String shedId FK
    DateTime at
    Float temperatureC
    Float humidityPct
    Float ammoniaPpm
    String source
    String note
  }
  WeatherObservation {
    String id PK
    String farmId FK
    DateTime at
    Float temperatureC
    Float feelsLikeC
    Float humidityPct
    Float rainMm
    Float windKph
    Json forecast
    String source
  }
  AlertThreshold {
    String id PK
    String farmId FK
    String metric
    Float minValue
    Float maxValue
    String severity
    String approvedBy
    String source
    Boolean active
  }
```

## Birds and daily records

```mermaid
erDiagram
  PoultryCategory |o--o{ Breed : "category"
  Breed ||--o{ BreedTarget : "breed"
  Farm ||--o{ Batch : "farm"
  Shed |o--o{ Batch : "shed"
  PoultryCategory ||--o{ Batch : "category"
  Breed |o--o{ Batch : "breed"
  Supplier |o--o{ Batch : "supplier"
  PurchaseOrder |o--o{ Batch : "purchaseOrder"
  ChickBatch |o--o{ Batch : "sourceChickBatch"
  Batch |o--o{ Batch : "parentBatch"
  Batch ||--o{ BirdMovement : "batch"
  Farm ||--o{ BirdMovement : "farm"
  Farm ||--o{ DailyRecord : "farm"
  Batch ||--o{ DailyRecord : "batch"
  Farm ||--o{ WeightSample : "farm"
  Batch ||--o{ WeightSample : "batch"
  Farm ||--o{ EggCollection : "farm"
  Batch ||--o{ EggCollection : "batch"
  PoultryCategory {
    String id PK
    String code
    String purpose
    String nameEn
    String nameMr
    String nameHi
    String aliases
    String eggShellColour
    String defaultStage
    String defaultSex
    Boolean tracksEggs
    Boolean tracksHatchingEggs
    Boolean tracksSex
    Boolean marketsByWeight
    Boolean active
  }
  Breed {
    String id PK
    String name
    String categoryId FK
    String eggShellColour
    String localAlias
    String manualSource
    String notes
  }
  BreedTarget {
    String id PK
    String breedId FK
    Int ageDays
    String metric
    String sex
    Decimal value
    String source
  }
  Batch {
    String id PK
    String code
    String farmId FK
    String shedId FK
    String categoryId FK
    String breedId FK
    String supplierId FK
    String purchaseOrderId FK
    String sourceChickBatchId FK
    String parentBatchId FK
    String stage
    String sex
    String eggShellColour
    DateTime hatchDate
    DateTime placementDate
    Int initialCount
    Int maleCount
    Int femaleCount
    Int liveCount
    Int liveMale
    Int liveFemale
    Int housedHens
    Decimal purchaseCost
    String feedProgramme
    String vetProgramme
    Int targetWeightG
    String status
    DateTime closedAt
    String closeNote
    String notes
  }
  BirdMovement {
    String id PK
    String batchId FK
    String farmId FK
    DateTime date
    String type
    String sex
    Int quantity
    String refType
    String refId FK
    String reason
    String userId FK
  }
  DailyRecord {
    String id PK
    String farmId FK
    String batchId FK
    DateTime date
    Int ageDays
    Int openingBirds
    Int mortality
    Int mortalityMale
    Int mortalityFemale
    Boolean deathsCounted
    Int culls
    Int cullsMale
    Int cullsFemale
    String mortalityReason
    Decimal feedKg
    Decimal feedMaleKg
    Decimal feedFemaleKg
    Decimal waterL
    Float tempMinC
    Float tempMaxC
    Float humidityPct
    String litter
    String health
    String remarks
    String source
  }
  WeightSample {
    String id PK
    String farmId FK
    String batchId FK
    DateTime date
    String sex
    Decimal averageG
    Int sampleSize
    Json weightsG
  }
  EggCollection {
    String id PK
    String farmId FK
    String batchId FK
    DateTime date
    Int total
    Int hatching
    Int floor
    Int dirty
    Int broken
    Int reject
    Int gradeLarge
    Int gradeMedium
    Int gradeSmall
    String shellColour
  }
```

## People, pay and tasks

```mermaid
erDiagram
  Farm ||--o{ Employee : "farm"
  Shed |o--o{ Employee : "shed"
  Hatchery |o--o{ Employee : "hatchery"
  Employee |o--o{ Employee : "manager"
  Farm ||--o{ Shift : "farm"
  Farm ||--o{ ShiftAssignment : "farm"
  Employee ||--o{ ShiftAssignment : "employee"
  Shift ||--o{ ShiftAssignment : "shift"
  Farm ||--o{ Attendance : "farm"
  Employee ||--o{ Attendance : "employee"
  Farm ||--o{ LeaveRequest : "farm"
  Employee ||--o{ LeaveRequest : "employee"
  Farm |o--o{ Holiday : "farm"
  Farm ||--o{ EmployeeAdvance : "farm"
  Employee ||--o{ EmployeeAdvance : "employee"
  Farm ||--o{ Payslip : "farm"
  Employee ||--o{ Payslip : "employee"
  Farm ||--o{ TrainingRecord : "farm"
  Employee ||--o{ TrainingRecord : "employee"
  Farm ||--o{ Task : "farm"
  Shed |o--o{ Task : "shed"
  Batch |o--o{ Task : "batch"
  Hatchery |o--o{ Task : "hatchery"
  Employee |o--o{ Task : "employee"
  Farm ||--o{ ReminderRule : "farm"
  PoultryCategory |o--o{ ReminderRule : "category"
  Employee |o--o{ ReminderRule : "employee"
  Employee {
    String id PK
    String code
    String name
    String farmId FK
    String shedId FK
    String hatcheryId FK
    String userId FK
    String managerId FK
    String phone
    String email
    String address
    String emergencyContact
    DateTime joiningDate
    String position
    String department
    String employmentType
    String payBasis
    Decimal payRate
    Decimal overtimeRate
    Decimal monthlyAllowance
    Int annualLeaveDays
    String status
  }
  Shift {
    String id PK
    String farmId FK
    String name
    String type
    String startTime
    String endTime
  }
  ShiftAssignment {
    String id PK
    String farmId FK
    String employeeId FK
    String shiftId FK
    DateTime fromDate
    DateTime toDate
  }
  Attendance {
    String id PK
    String farmId FK
    String employeeId FK
    DateTime date
    String status
    DateTime checkIn
    DateTime checkOut
    Decimal hours
    Decimal overtimeHours
    Float latitude
    Float longitude
    Boolean gpsConsent
    String approval
    String approvedById FK
    String correctionReason
  }
  LeaveRequest {
    String id PK
    String farmId FK
    String employeeId FK
    String type
    DateTime fromDate
    DateTime toDate
    Decimal days
    String reason
    String status
    String decidedById FK
    String decisionNote
  }
  Holiday {
    String id PK
    DateTime date
    String name
    String farmId FK
  }
  EmployeeAdvance {
    String id PK
    String farmId FK
    String employeeId FK
    DateTime date
    Decimal amount
    Decimal recovered
    String notes
  }
  Payslip {
    String id PK
    String farmId FK
    String employeeId FK
    String month
    String basis
    Decimal rate
    Decimal payableDays
    Decimal hours
    Decimal basePay
    Decimal overtimePay
    Decimal allowances
    Decimal bonus
    Decimal deductions
    Decimal advanceRecovery
    Decimal netPay
    Decimal paidAmount
    String status
    String approvedById FK
    String notes
  }
  TrainingRecord {
    String id PK
    String farmId FK
    String employeeId FK
    String topic
    String type
    DateTime date
    DateTime expiresOn
    String trainer
    Boolean completed
    String notes
  }
  Task {
    String id PK
    String farmId FK
    String shedId FK
    String batchId FK
    String hatcheryId FK
    String employeeId FK
    String titleKey
    String title
    Json params
    String reason
    String instructions
    String sopCode
    String priority
    DateTime dueDate
    Int ageDays
    Json checklist
    Boolean requiresApproval
    String status
    DateTime completedAt
    String completedById FK
    String approvedById FK
    String remarks
    String source
    String dedupeKey
  }
  ReminderRule {
    String id PK
    String farmId FK
    String categoryId FK
    String employeeId FK
    String title
    String instructions
    String frequency
    Int everyDays
    Int fromAgeDays
    Int toAgeDays
    DateTime startDate
    DateTime endDate
    String sopCode
    Boolean active
  }
```

## Stock and buying

```mermaid
erDiagram
  Supplier |o--o{ Product : "supplier"
  Farm ||--o{ StockLocation : "farm"
  Hatchery |o--o{ StockLocation : "hatchery"
  Product ||--o{ StockLot : "product"
  Supplier |o--o{ StockLot : "supplier"
  StockLot ||--o{ StockBalance : "lot"
  StockLocation ||--o{ StockBalance : "location"
  Product ||--o{ StockBalance : "product"
  StockLot ||--o{ StockMovement : "lot"
  StockLocation ||--o{ StockMovement : "location"
  Product ||--o{ StockMovement : "product"
  Farm ||--o{ StockMovement : "farm"
  Batch |o--o{ StockMovement : "batch"
  Farm ||--o{ PurchaseOrder : "farm"
  Supplier ||--o{ PurchaseOrder : "supplier"
  PurchaseOrder ||--o{ PurchaseOrderLine : "order"
  Product |o--o{ PurchaseOrderLine : "product"
  Farm ||--o{ GoodsReceipt : "farm"
  PurchaseOrder ||--o{ GoodsReceipt : "order"
  Supplier ||--o{ GoodsReceipt : "supplier"
  StockLocation ||--o{ GoodsReceipt : "location"
  GoodsReceipt ||--o{ GoodsReceiptLine : "receipt"
  PurchaseOrderLine ||--o{ GoodsReceiptLine : "orderLine"
  Product ||--o{ GoodsReceiptLine : "product"
  StockLot |o--o{ GoodsReceiptLine : "lot"
  Farm ||--o{ TemperatureLog : "farm"
  StockLocation ||--o{ TemperatureLog : "location"
  Supplier {
    String id PK
    String name
    String categories
    String contactName
    String phone
    String email
    String address
    String gstin
    String paymentTerms
    String status
  }
  Product {
    String id PK
    String code
    String name
    String category
    String feedType
    String brand
    String manufacturer
    String supplierId FK
    String unit
    Decimal packSize
    Decimal reorderLevel
    String issueRule
    Decimal purchasePrice
    String storageInstructions
    Float storageMinC
    Float storageMaxC
    String specification
    Int withdrawalDays
    Boolean active
  }
  StockLocation {
    String id PK
    String farmId FK
    String hatcheryId FK
    String name
    String type
    Float minC
    Float maxC
    String status
  }
  StockLot {
    String id PK
    String productId FK
    String supplierId FK
    String lotNumber
    DateTime manufacturedOn
    DateTime expiresOn
    Decimal unitCost
    String status
    String statusReason
    String reviewedById FK
    String reviewNote
  }
  StockBalance {
    String id PK
    String lotId FK
    String locationId FK
    String productId FK
    Decimal quantity
    Decimal reserved
  }
  StockMovement {
    String id PK
    String lotId FK
    String locationId FK
    String productId FK
    String farmId FK
    String batchId FK
    DateTime date
    String type
    Decimal quantity
    Decimal unitCost
    String refType
    String refId FK
    String reason
    String userId FK
  }
  PurchaseOrder {
    String id PK
    String code
    String farmId FK
    String supplierId FK
    DateTime orderDate
    DateTime expectedDate
    String status
    String approvedById FK
    DateTime approvedAt
    Decimal total
    String notes
  }
  PurchaseOrderLine {
    String id PK
    String orderId FK
    String productId FK
    String description
    Decimal quantity
    Decimal unitPrice
    Decimal receivedQty
    Decimal rejectedQty
  }
  GoodsReceipt {
    String id PK
    String code
    String farmId FK
    String orderId FK
    String supplierId FK
    String locationId FK
    DateTime date
    String invoiceNo
    Decimal amount
    Decimal paidAmount
    Boolean qualityOk
    Float arrivalTempC
    String notes
    String receivedById FK
  }
  GoodsReceiptLine {
    String id PK
    String receiptId FK
    String orderLineId FK
    String productId FK
    String lotId FK
    Decimal receivedQty
    Decimal rejectedQty
    Decimal unitPrice
  }
  TemperatureLog {
    String id PK
    String farmId FK
    String locationId FK
    DateTime at
    Float temperatureC
    Boolean outOfRange
    String action
    String userId FK
  }
```

## Health

```mermaid
erDiagram
  PoultryCategory |o--o{ HealthProgrammeItem : "category"
  Breed |o--o{ HealthProgrammeItem : "breed"
  Farm |o--o{ HealthProgrammeItem : "farm"
  Product |o--o{ HealthProgrammeItem : "product"
  Farm ||--o{ HealthAdministration : "farm"
  Batch ||--o{ HealthAdministration : "batch"
  Product ||--o{ HealthAdministration : "product"
  StockLot ||--o{ HealthAdministration : "lot"
  HealthProgrammeItem |o--o{ HealthAdministration : "programmeItem"
  Farm ||--o{ HealthObservation : "farm"
  Batch ||--o{ HealthObservation : "batch"
  HealthProgrammeItem {
    String id PK
    String categoryId FK
    String breedId FK
    String farmId FK
    Int ageDays
    String name
    String kind
    String productId FK
    String route
    String sourceProtocol
    String instructions
    String status
    String authorizedById FK
    String authorizedByName
    DateTime authorizedAt
  }
  HealthAdministration {
    String id PK
    String farmId FK
    String batchId FK
    String productId FK
    String lotId FK
    String programmeItemId FK
    String kind
    DateTime date
    Decimal quantity
    Int birdsTreated
    String route
    String authorizedBy
    String administeredBy
    DateTime withdrawalUntil
    String remarks
    String userId FK
  }
  HealthObservation {
    String id PK
    String farmId FK
    String batchId FK
    DateTime date
    String signs
    String severity
    Int affectedCount
    Boolean vetRequired
    String status
    String outcome
    String userId FK
  }
```

## Hatchery

```mermaid
erDiagram
  Farm ||--o{ Hatchery : "farm"
  Farm ||--o{ HatcheryMachine : "farm"
  Hatchery ||--o{ HatcheryMachine : "hatchery"
  Farm ||--o{ EggLot : "farm"
  Hatchery ||--o{ EggLot : "hatchery"
  Batch |o--o{ EggLot : "sourceBatch"
  Supplier |o--o{ EggLot : "supplier"
  Breed |o--o{ EggLot : "breed"
  EggLot ||--o{ EggMovement : "eggLot"
  Farm ||--o{ IncubationBatch : "farm"
  Hatchery ||--o{ IncubationBatch : "hatchery"
  HatcheryMachine ||--o{ IncubationBatch : "setter"
  HatcheryMachine |o--o{ IncubationBatch : "hatcher"
  IncubationBatch ||--o{ IncubationEgg : "incubation"
  EggLot ||--o{ IncubationEgg : "eggLot"
  Farm ||--o{ IncubationReading : "farm"
  IncubationBatch ||--o{ IncubationReading : "incubation"
  Farm ||--o{ Candling : "farm"
  IncubationBatch ||--o{ Candling : "incubation"
  Farm ||--o{ HatcherTransfer : "farm"
  IncubationBatch ||--o{ HatcherTransfer : "incubation"
  HatcheryMachine ||--o{ HatcherTransfer : "setter"
  HatcheryMachine ||--o{ HatcherTransfer : "hatcher"
  Farm ||--o{ HatchResult : "farm"
  IncubationBatch ||--o{ HatchResult : "incubation"
  Farm ||--o{ ChickBatch : "farm"
  Hatchery ||--o{ ChickBatch : "hatchery"
  IncubationBatch ||--o{ ChickBatch : "incubation"
  Breed |o--o{ ChickBatch : "breed"
  Hatchery {
    String id PK
    String farmId FK
    String name
    Int capacity
    String location
    String status
  }
  HatcheryMachine {
    String id PK
    String farmId FK
    String hatcheryId FK
    String code
    String type
    Int capacity
    String status
    DateTime lastCalibrated
  }
  EggLot {
    String id PK
    String code
    String farmId FK
    String hatcheryId FK
    String sourceBatchId FK
    String supplierId FK
    String breedId FK
    DateTime collectionDate
    DateTime receivedDate
    Int received
    Int clean
    Int dirty
    Int damaged
    Int rejected
    Int available
    String storageRoom
    Float storageTempC
    Float storageHumidityPct
    String shellColour
    Decimal unitCost
    String inspection
    String userId FK
  }
  EggMovement {
    String id PK
    String eggLotId FK
    DateTime date
    String type
    Int quantity
    String refType
    String refId FK
    String reason
    String userId FK
  }
  IncubationBatch {
    String id PK
    String code
    String farmId FK
    String hatcheryId FK
    String setterId FK
    String hatcherId FK
    DateTime setDate
    DateTime expectedHatchDate
    Int eggsSet
    String programme
    String programmeSource
    String status
    String operator
  }
  IncubationEgg {
    String id PK
    String incubationId FK
    String eggLotId FK
    Int quantity
  }
  IncubationReading {
    String id PK
    String farmId FK
    String incubationId FK
    DateTime at
    Float temperatureC
    Float humidityPct
    Boolean turned
    String ventilation
    String note
    String userId FK
  }
  Candling {
    String id PK
    String farmId FK
    String incubationId FK
    DateTime date
    Int checked
    Int fertile
    Int clear
    Int deadEmbryos
    Int removed
    String operator
    String remarks
  }
  HatcherTransfer {
    String id PK
    String farmId FK
    String incubationId FK
    DateTime date
    String setterId FK
    String hatcherId FK
    Int quantity
    Json checklist
    String userId FK
  }
  HatchResult {
    String id PK
    String farmId FK
    String incubationId FK
    DateTime date
    Int hatched
    Int unhatched
    Int deadChicks
    Int weakChicks
    Int rejectChicks
    Int goodChicks
    String remarks
  }
  ChickBatch {
    String id PK
    String code
    String farmId FK
    String hatcheryId FK
    String incubationId FK
    String breedId FK
    DateTime hatchDate
    Int quantity
    Int available
    String sex
    Decimal sampleWeightG
    String quality
    String vaccination
  }
```

## Selling, delivery and money

```mermaid
erDiagram
  Employee |o--o{ Vehicle : "driver"
  Farm ||--o{ Sale : "farm"
  Customer ||--o{ Sale : "customer"
  Batch |o--o{ Sale : "batch"
  ChickBatch |o--o{ Sale : "chickBatch"
  EggLot |o--o{ Sale : "eggLot"
  Farm ||--o{ Delivery : "farm"
  Sale |o--o{ Delivery : "sale"
  Customer |o--o{ Delivery : "customer"
  Supplier |o--o{ Delivery : "supplier"
  Batch |o--o{ Delivery : "batch"
  ChickBatch |o--o{ Delivery : "chickBatch"
  Vehicle |o--o{ Delivery : "vehicle"
  Employee |o--o{ Delivery : "driver"
  Delivery ||--o{ DeliveryEvent : "delivery"
  Delivery ||--o{ ProofOfDelivery : "delivery"
  Farm ||--o{ Payment : "farm"
  Sale |o--o{ Payment : "sale"
  GoodsReceipt |o--o{ Payment : "receipt"
  Payslip |o--o{ Payment : "payslip"
  Farm ||--o{ LedgerEntry : "farm"
  Batch |o--o{ LedgerEntry : "batch"
  Customer {
    String id PK
    String name
    String phone
    String address
    String gstin
    Decimal creditLimit
    String status
  }
  Vehicle {
    String id PK
    String number
    String type
    String capacity
    String driverId FK
    DateTime insuranceExpiry
    DateTime permitExpiry
    DateTime lastServiceDate
    DateTime lastDisinfectedAt
    String status
  }
  Sale {
    String id PK
    String code
    String farmId FK
    String customerId FK
    String batchId FK
    String chickBatchId FK
    String eggLotId FK
    String type
    DateTime date
    Decimal quantity
    String unit
    Decimal weightKg
    String pricePer
    Decimal unitPrice
    Decimal subtotal
    Float taxRate
    Decimal tax
    Decimal total
    Decimal paidAmount
    String status
    String notes
  }
  Delivery {
    String id PK
    String code
    String farmId FK
    String direction
    String type
    String saleId FK
    String customerId FK
    String supplierId FK
    String batchId FK
    String chickBatchId FK
    String vehicleId FK
    String driverId FK
    String source
    String destination
    String contactPhone
    Decimal quantity
    String unit
    Int boxes
    DateTime plannedDispatch
    DateTime plannedArrival
    DateTime dispatchedAt
    DateTime arrivedAt
    Decimal transportCost
    Decimal receivedQty
    Decimal rejectedQty
    Int deadOnArrival
    String discrepancyNote
    String status
  }
  DeliveryEvent {
    String id PK
    String deliveryId FK
    String status
    String note
    String userId FK
  }
  ProofOfDelivery {
    String id PK
    String deliveryId FK
    String receiverName
    String signature
    DateTime at
    Decimal deliveredQty
    Decimal rejectedQty
    String remarks
  }
  Payment {
    String id PK
    String farmId FK
    String direction
    String saleId FK
    String receiptId FK
    String payslipId FK
    DateTime date
    Decimal amount
    String method
    String reference
    String userId FK
  }
  LedgerEntry {
    String id PK
    String farmId FK
    String batchId FK
    String type
    String category
    DateTime date
    Decimal amount
    String description
    String refType
    String refId FK
    String reversalOf
    String userId FK
  }
```

## Messages, advisor and guides

```mermaid
erDiagram
  Farm |o--o{ Notification : "farm"
  Notification ||--o{ NotificationDelivery : "notification"
  Farm |o--o{ AiConversation : "farm"
  AiConversation ||--o{ AiMessage : "conversation"
  Farm ||--o{ AiRecommendation : "farm"
  Batch |o--o{ AiRecommendation : "batch"
  AiMessage |o--o{ AiRecommendation : "message"
  Farm ||--o{ SopCompletion : "farm"
  Notification {
    String id PK
    String userId FK
    String farmId FK
    String severity
    String titleKey
    Json params
    String link
    String dedupeKey
    DateTime readAt
  }
  NotificationDelivery {
    String id PK
    String notificationId FK
    String channel
    String status
    Int attempts
    String lastError
    DateTime sentAt
  }
  PushSubscription {
    String id PK
    String userId FK
    String endpoint
    String p256dh
    String auth
  }
  AiConversation {
    String id PK
    String userId FK
    String farmId FK
    String title
  }
  AiMessage {
    String id PK
    String conversationId FK
    String role
    String content
    Json facts
    String provider
  }
  AiRecommendation {
    String id PK
    String farmId FK
    String batchId FK
    String messageId FK
    String summary
    String priority
    String status
    String decidedById FK
  }
  SopDocument {
    String id PK
    String code
    String locale
    String title
    String objective
    Json body
    String kind
    String source
    String approvedBy
    DateTime approvedAt
    String status
    String searchText
  }
  SopCompletion {
    String id PK
    String farmId FK
    String code
    DateTime date
    Json checklist
    String doneBy
    String userId FK
  }
```
