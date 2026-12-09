"""
SQLAlchemy Data Models for Pulse
Adheres to Section 3: Shared Data Model
"""

import uuid
from datetime import datetime
from sqlalchemy import (
    Column,
    String,
    Boolean,
    Float,
    Integer,
    DateTime,
    ForeignKey,
    Text,
    Table,
)
from sqlalchemy.orm import relationship
from database import Base

# Association Table: Hospital <-> Department
hospital_departments = Table(
    "hospital_departments",
    Base.metadata,
    Column("hospital_id", String, ForeignKey("hospital_profiles.id", ondelete="CASCADE"), primary_key=True),
    Column("department_id", String, ForeignKey("departments.id", ondelete="CASCADE"), primary_key=True),
)

# Association Table: Hospital <-> Facility
hospital_facilities = Table(
    "hospital_facilities",
    Base.metadata,
    Column("hospital_id", String, ForeignKey("hospital_profiles.id", ondelete="CASCADE"), primary_key=True),
    Column("facility_id", String, ForeignKey("facilities.id", ondelete="CASCADE"), primary_key=True),
)

class UserAccount(Base):
    __tablename__ = "user_accounts"

    id = Column(String, primary_key=True, default=lambda: f"usr_{uuid.uuid4().hex[:12]}")
    role = Column(String, nullable=False)  # 'driver', 'hospital', 'admin'
    identifier = Column(String, unique=True, nullable=False, index=True) # phone, 10-digit ID, or email
    name = Column(String, nullable=False)
    password_hash = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    driver_profile = relationship("DriverProfile", back_populates="user", uselist=False)
    hospital_profile = relationship("HospitalProfile", back_populates="user", uselist=False)

class DriverProfile(Base):
    __tablename__ = "driver_profiles"

    id = Column(String, primary_key=True, default=lambda: f"dr_{uuid.uuid4().hex[:12]}")
    user_id = Column(String, ForeignKey("user_accounts.id", ondelete="CASCADE"), unique=True)
    full_name = Column(String, nullable=False)
    vehicle_number = Column(String, unique=True, nullable=False, index=True) # text to preserve characters
    phone_number = Column(String, nullable=False, index=True) # text
    approval_status = Column(String, default="pending", index=True) # 'pending', 'approved', 'rejected', 'correction_needed'
    correction_reason = Column(Text, nullable=True)
    submission_time = Column(DateTime, default=datetime.utcnow)
    decision_time = Column(DateTime, nullable=True)
    decided_by_admin_id = Column(String, nullable=True)

    current_lat = Column(Float, nullable=True)
    current_lng = Column(Float, nullable=True)
    accuracy_meters = Column(Float, nullable=True)
    is_manual_location = Column(Boolean, default=False)
    location_updated_at = Column(DateTime, nullable=True)

    user = relationship("UserAccount", back_populates="driver_profile")
    journeys = relationship("ActiveJourney", back_populates="driver")

class HospitalProfile(Base):
    __tablename__ = "hospital_profiles"

    id = Column(String, primary_key=True, default=lambda: f"hosp_{uuid.uuid4().hex[:12]}")
    user_id = Column(String, ForeignKey("user_accounts.id", ondelete="CASCADE"), unique=True)
    hospital_name = Column(String, nullable=False, index=True)
    identification_number = Column(String(10), unique=True, nullable=False, index=True) # 10 digits as text
    contact_phone = Column(String, nullable=False)
    email = Column(String, nullable=False)
    full_address = Column(Text, nullable=False)

    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    original_location_link = Column(Text, nullable=True)
    location_confirmed_at = Column(DateTime, default=datetime.utcnow)

    emergency_hours = Column(String, default="24/7")
    is_24_hour_emergency = Column(Boolean, default=True)
    short_description = Column(Text, nullable=True)
    supporting_doc_name = Column(String, nullable=True)
    approval_status = Column(String, default="pending", index=True)
    correction_reason = Column(Text, nullable=True)
    submission_time = Column(DateTime, default=datetime.utcnow)
    decision_time = Column(DateTime, nullable=True)
    decided_by_admin_id = Column(String, nullable=True)

    user = relationship("UserAccount", back_populates="hospital_profile")
    departments = relationship("Department", secondary=hospital_departments, back_populates="hospitals")
    facilities = relationship("Facility", secondary=hospital_facilities, back_populates="hospitals")
    notifications = relationship("IncomingCaseNotification", back_populates="destination_hospital")

class Department(Base):
    __tablename__ = "departments"

    id = Column(String, primary_key=True, default=lambda: f"dept_{uuid.uuid4().hex[:8]}")
    name = Column(String, unique=True, nullable=False)

    hospitals = relationship("HospitalProfile", secondary=hospital_departments, back_populates="departments")

class Facility(Base):
    __tablename__ = "facilities"

    id = Column(String, primary_key=True, default=lambda: f"fac_{uuid.uuid4().hex[:8]}")
    name = Column(String, unique=True, nullable=False)

    hospitals = relationship("HospitalProfile", secondary=hospital_facilities, back_populates="facilities")

class ActiveJourney(Base):
    __tablename__ = "active_journeys"

    id = Column(String, primary_key=True, default=lambda: f"jrn_{uuid.uuid4().hex[:12]}")
    driver_id = Column(String, ForeignKey("driver_profiles.id"), nullable=False)
    hospital_id = Column(String, ForeignKey("hospital_profiles.id"), nullable=False)
    status = Column(String, default="active", index=True) # 'active', 'completed', 'cancelled'
    origin_lat = Column(Float, nullable=False)
    origin_lng = Column(Float, nullable=False)
    destination_lat = Column(Float, nullable=False)
    destination_lng = Column(Float, nullable=False)
    road_distance_km = Column(Float, nullable=False)
    remaining_duration_minutes = Column(Integer, nullable=False)
    estimated_arrival_time = Column(DateTime, nullable=False)
    estimate_last_updated = Column(DateTime, default=datetime.utcnow)
    route_geometry_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    driver = relationship("DriverProfile", back_populates="journeys")
    notifications = relationship("IncomingCaseNotification", back_populates="journey")

class IncomingCaseNotification(Base):
    __tablename__ = "incoming_case_notifications"

    id = Column(String, primary_key=True, default=lambda: f"notif_{uuid.uuid4().hex[:12]}")
    journey_id = Column(String, ForeignKey("active_journeys.id"), nullable=True)
    driver_account_id = Column(String, nullable=False)
    destination_hospital_id = Column(String, ForeignKey("hospital_profiles.id"), nullable=False, index=True)
    driver_name = Column(String, nullable=False)
    vehicle_number = Column(String, nullable=False)
    contact_number = Column(String, nullable=False)
    reported_emergency = Column(Text, nullable=False)
    available_eta = Column(DateTime, nullable=False)
    remaining_duration_minutes = Column(Integer, nullable=False)
    time_sent = Column(DateTime, default=datetime.utcnow, index=True)
    last_updated = Column(DateTime, default=datetime.utcnow)
    is_read = Column(Boolean, default=False)
    read_at = Column(DateTime, nullable=True)
    client_request_id = Column(String, unique=True, nullable=True) # duplicate prevention

    destination_hospital = relationship("HospitalProfile", back_populates="notifications")
    journey = relationship("ActiveJourney", back_populates="notifications")

class TrafficSignalJunction(Base):
    __tablename__ = "traffic_signal_junctions"

    id = Column(String, primary_key=True)
    label = Column(String, nullable=False) # 'Signal A', 'Signal B'
    name = Column(String, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    approach_radius_meters = Column(Integer, default=180)
    road_name = Column(String, nullable=True)
    osm_node_id = Column(String, nullable=True)
    status = Column(String, default="idle")

class WarningBoardEvent(Base):
    __tablename__ = "warning_board_events"

    id = Column(String, primary_key=True, default=lambda: f"ev_{uuid.uuid4().hex[:12]}")
    board_id = Column(String, nullable=False, index=True)
    journey_id = Column(String, nullable=True)
    signal_id = Column(String, nullable=True)
    action = Column(String, nullable=False) # 'ACTIVATE' or 'CLEAR'
    message = Column(Text, nullable=False)
    direction = Column(String, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    acknowledged = Column(Boolean, default=True)
