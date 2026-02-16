export enum SdkEnvironment {
  Production = 'https://open-wearables-production.up.railway.app/api/v1',
  Sandbox = 'https://sandbox.api.openwearables.io',
}

export enum SdkStatus {
  NotConfigured = 'notConfigured',
  Configured = 'configured',
  SignedIn = 'signedIn',
}

export interface User {
  userId: string;
}

export enum HealthDataType {
  // Activity / movement
  Steps = 'steps',
  DistanceWalkingRunning = 'distanceWalkingRunning',
  DistanceCycling = 'distanceCycling',
  FlightsClimbed = 'flightsClimbed',
  WalkingSpeed = 'walkingSpeed',
  WalkingStepLength = 'walkingStepLength',
  WalkingAsymmetryPercentage = 'walkingAsymmetryPercentage',
  WalkingDoubleSupportPercentage = 'walkingDoubleSupportPercentage',
  SixMinuteWalkTestDistance = 'sixMinuteWalkTestDistance',

  // Energy
  ActiveEnergy = 'activeEnergy',
  BasalEnergy = 'basalEnergy',

  // Heart
  HeartRate = 'heartRate',
  RestingHeartRate = 'restingHeartRate',
  HeartRateVariabilitySDNN = 'heartRateVariabilitySDNN',
  Vo2Max = 'vo2Max',
  OxygenSaturation = 'oxygenSaturation',

  // Respiratory
  RespiratoryRate = 'respiratoryRate',

  // Body
  BodyMass = 'bodyMass',
  Height = 'height',
  BMI = 'bmi',
  BodyFatPercentage = 'bodyFatPercentage',
  LeanBodyMass = 'leanBodyMass',
  WaistCircumference = 'waistCircumference',
  BodyTemperature = 'bodyTemperature',

  // Glucose / insulin
  BloodGlucose = 'bloodGlucose',
  InsulinDelivery = 'insulinDelivery',

  // Blood pressure
  BloodPressureSystolic = 'bloodPressureSystolic',
  BloodPressureDiastolic = 'bloodPressureDiastolic',
  BloodPressure = 'bloodPressure',

  // Nutrition
  DietaryEnergyConsumed = 'dietaryEnergyConsumed',
  DietaryCarbohydrates = 'dietaryCarbohydrates',
  DietaryProtein = 'dietaryProtein',
  DietaryFatTotal = 'dietaryFatTotal',
  DietaryWater = 'dietaryWater',

  // Sleep / mindfulness
  Sleep = 'sleep',
  MindfulSession = 'mindfulSession',

  // Reproductive
  MenstrualFlow = 'menstrualFlow',
  CervicalMucusQuality = 'cervicalMucusQuality',
  OvulationTestResult = 'ovulationTestResult',
  SexualActivity = 'sexualActivity',

  // Workouts
  Workout = 'workout',
}

export interface ConfigOptions {
  environment?: SdkEnvironment;
  customSyncUrl?: string;
}

export interface SignInOptions {
  userId: string;
  accessToken: string;
  appId?: string;
  appSecret?: string;
  baseUrl?: string;
}

export interface StoredCredentials {
  userId: string | null;
  accessToken: string | null;
  customSyncUrl: string | null;
  isSyncActive: boolean;
}

export interface SyncStatus {
  hasResumableSession: boolean;
  sentCount: number;
  completedTypes: number;
  isFullExport: boolean;
  createdAt: string | null;
}

export interface SyncStatusChangeEvent {
  isSyncing: boolean;
  error?: string;
}

export type PermissionOutcome =
  | 'success'               // Dialog shown (iOS always returns this)
  | 'healthDataUnavailable'  // Device doesn't support HealthKit/Health Connect
  | 'cancelled'             // Android only — user dismissed dialog
  | 'notPrompted'           // Android only — permissions already determined
  | 'unknownError';          // Unexpected failure

export interface Subscription {
  remove: () => void;
}
