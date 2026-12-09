"""
Pydantic Schemas for Pulse API
"""

from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field, EmailStr

# Driver Schemas
class DriverRegisterRequest(BaseModel):
    fullName: str
    vehicleNumber: str
    phoneNumber: str
    otpCode: str

class DriverLoginRequest(BaseModel):
    vehicleNumber: str
    phoneNumber: str
    otpCode: Optional[str] = None

class DriverLocationUpdateRequest(BaseModel):
    lat: float
    lng: float
    accuracy: Optional[float] = 10.0
    isManual: Optional[bool] = False

# Hospital Schemas
class HospitalLocationSchema(BaseModel):
    lat: float
    lng: float
    originalLink: Optional[str] = None
    confirmedAt: Optional[str] = None

class HospitalRegisterRequest(BaseModel):
    hospitalName: str
    identificationNumber: str = Field(..., pattern=r"^\d{10}$", description="Exactly 10 digits as text")
    contactPhone: str
    email: EmailStr
    password: str
    fullAddress: str
    location: HospitalLocationSchema
    departments: List[str] = []
    facilities: List[str] = []
    emergencyHours: Optional[str] = "24/7"
    is24HourEmergency: Optional[bool] = True
    shortDescription: Optional[str] = ""
    supportingDocName: Optional[str] = "Accreditation.pdf"

class HospitalLoginRequest(BaseModel):
    identificationNumber: str
    password: str

class HospitalProfileUpdateRequest(BaseModel):
    contactPhone: Optional[str] = None
    fullAddress: Optional[str] = None
    location: Optional[HospitalLocationSchema] = None
    departments: Optional[List[str]] = None
    facilities: Optional[List[str]] = None
    emergencyHours: Optional[str] = None
    is24HourEmergency: Optional[bool] = None
    shortDescription: Optional[str] = None

# Admin Approval Schemas
class DecisionRequest(BaseModel):
    decision: str = Field(..., pattern=r"^(approved|rejected|correction_needed)$")
    reason: Optional[str] = None
    adminId: Optional[str] = "admin-1"

# Search Schemas
class HospitalSearchRequest(BaseModel):
    originLat: Optional[float] = None
    originLng: Optional[float] = None
    query: Optional[str] = None
    radiusKm: Optional[float] = None
    departments: Optional[List[str]] = None
    facilities: Optional[List[str]] = None
    limit: Optional[int] = 50

# Routing Schemas
class RouteRequest(BaseModel):
    originLat: float
    originLng: float
    destinationLat: float
    destinationLng: float

# Journey Schemas
class JourneyCreateRequest(BaseModel):
    driverId: str
    hospitalId: str
    driverName: str
    vehicleNumber: str
    driverPhone: str
    originLat: float
    originLng: float
    destinationLat: float
    destinationLng: float
    roadDistanceKm: float
    durationMinutes: int
    routeGeometry: Optional[List[List[float]]] = None

class JourneyRefreshEtaRequest(BaseModel):
    durationMinutes: Optional[int] = None
    roadDistanceKm: Optional[float] = None

# Notification Schemas
class NotificationCreateRequest(BaseModel):
    journeyId: Optional[str] = None
    driverAccountId: str
    destinationHospitalId: str
    driverName: str
    vehicleNumber: str
    contactNumber: str
    reportedEmergency: str
    availableEta: str
    remainingDurationMinutes: int
    clientRequestId: Optional[str] = None

# Signal Demonstration Schemas
class RoadsideBoardCommandRequest(BaseModel):
    boardId: str
    journeyId: Optional[str] = None
    alertId: Optional[str] = None
    action: str = Field(..., pattern=r"^(ACTIVATE|CLEAR)$")
    direction: Optional[str] = "Northbound"
    timestamp: Optional[str] = None
    expiry: Optional[str] = None
