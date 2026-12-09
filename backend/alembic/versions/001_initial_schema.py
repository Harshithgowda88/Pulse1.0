"""
001_initial_schema: Initial schema migration for Pulse shared data model
"""

from alembic import op
import sqlalchemy as sa

revision = '001_initial_schema'
down_revision = None
branch_labels = None
depends_on = None

def upgrade() -> None:
    # 1. User Accounts
    op.create_table(
        'user_accounts',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('role', sa.String(), nullable=False),
        sa.Column('identifier', sa.String(), nullable=False, unique=True, index=True),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('password_hash', sa.String(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now()),
    )

    # 2. Driver Profiles
    op.create_table(
        'driver_profiles',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('user_id', sa.String(), sa.ForeignKey('user_accounts.id', ondelete='CASCADE'), unique=True),
        sa.Column('full_name', sa.String(), nullable=False),
        sa.Column('vehicle_number', sa.String(), nullable=False, unique=True, index=True),
        sa.Column('phone_number', sa.String(), nullable=False, index=True),
        sa.Column('approval_status', sa.String(), server_default='pending', index=True),
        sa.Column('correction_reason', sa.Text(), nullable=True),
        sa.Column('submission_time', sa.DateTime(), server_default=sa.func.now()),
        sa.Column('decision_time', sa.DateTime(), nullable=True),
        sa.Column('decided_by_admin_id', sa.String(), nullable=True),
        sa.Column('current_lat', sa.Float(), nullable=True),
        sa.Column('current_lng', sa.Float(), nullable=True),
        sa.Column('accuracy_meters', sa.Float(), nullable=True),
        sa.Column('is_manual_location', sa.Boolean(), server_default='false'),
        sa.Column('location_updated_at', sa.DateTime(), nullable=True),
    )

    # 3. Hospital Profiles
    op.create_table(
        'hospital_profiles',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('user_id', sa.String(), sa.ForeignKey('user_accounts.id', ondelete='CASCADE'), unique=True),
        sa.Column('hospital_name', sa.String(), nullable=False, index=True),
        sa.Column('identification_number', sa.String(10), nullable=False, unique=True, index=True),
        sa.Column('contact_phone', sa.String(), nullable=False),
        sa.Column('email', sa.String(), nullable=False),
        sa.Column('full_address', sa.Text(), nullable=False),
        sa.Column('latitude', sa.Float(), nullable=False),
        sa.Column('longitude', sa.Float(), nullable=False),
        sa.Column('original_location_link', sa.Text(), nullable=True),
        sa.Column('location_confirmed_at', sa.DateTime(), server_default=sa.func.now()),
        sa.Column('emergency_hours', sa.String(), server_default='24/7'),
        sa.Column('is_24_hour_emergency', sa.Boolean(), server_default='true'),
        sa.Column('short_description', sa.Text(), nullable=True),
        sa.Column('supporting_doc_name', sa.String(), nullable=True),
        sa.Column('approval_status', sa.String(), server_default='pending', index=True),
        sa.Column('correction_reason', sa.Text(), nullable=True),
        sa.Column('submission_time', sa.DateTime(), server_default=sa.func.now()),
        sa.Column('decision_time', sa.DateTime(), nullable=True),
        sa.Column('decided_by_admin_id', sa.String(), nullable=True),
    )

    # 4. Departments
    op.create_table(
        'departments',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('name', sa.String(), nullable=False, unique=True),
    )

    # 5. Facilities
    op.create_table(
        'facilities',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('name', sa.String(), nullable=False, unique=True),
    )

    # 6. Junction Tables
    op.create_table(
        'hospital_departments',
        sa.Column('hospital_id', sa.String(), sa.ForeignKey('hospital_profiles.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('department_id', sa.String(), sa.ForeignKey('departments.id', ondelete='CASCADE'), primary_key=True),
    )

    op.create_table(
        'hospital_facilities',
        sa.Column('hospital_id', sa.String(), sa.ForeignKey('hospital_profiles.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('facility_id', sa.String(), sa.ForeignKey('facilities.id', ondelete='CASCADE'), primary_key=True),
    )

    # 7. Active Journeys
    op.create_table(
        'active_journeys',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('driver_id', sa.String(), sa.ForeignKey('driver_profiles.id'), nullable=False),
        sa.Column('hospital_id', sa.String(), sa.ForeignKey('hospital_profiles.id'), nullable=False),
        sa.Column('status', sa.String(), server_default='active', index=True),
        sa.Column('origin_lat', sa.Float(), nullable=False),
        sa.Column('origin_lng', sa.Float(), nullable=False),
        sa.Column('destination_lat', sa.Float(), nullable=False),
        sa.Column('destination_lng', sa.Float(), nullable=False),
        sa.Column('road_distance_km', sa.Float(), nullable=False),
        sa.Column('remaining_duration_minutes', sa.Integer(), nullable=False),
        sa.Column('estimated_arrival_time', sa.DateTime(), nullable=False),
        sa.Column('estimate_last_updated', sa.DateTime(), server_default=sa.func.now()),
        sa.Column('route_geometry_json', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now()),
    )

    # 8. Incoming Case Notifications
    op.create_table(
        'incoming_case_notifications',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('journey_id', sa.String(), sa.ForeignKey('active_journeys.id'), nullable=True),
        sa.Column('driver_account_id', sa.String(), nullable=False),
        sa.Column('destination_hospital_id', sa.String(), sa.ForeignKey('hospital_profiles.id'), nullable=False, index=True),
        sa.Column('driver_name', sa.String(), nullable=False),
        sa.Column('vehicle_number', sa.String(), nullable=False),
        sa.Column('contact_number', sa.String(), nullable=False),
        sa.Column('reported_emergency', sa.Text(), nullable=False),
        sa.Column('available_eta', sa.DateTime(), nullable=False),
        sa.Column('remaining_duration_minutes', sa.Integer(), nullable=False),
        sa.Column('time_sent', sa.DateTime(), server_default=sa.func.now(), index=True),
        sa.Column('last_updated', sa.DateTime(), server_default=sa.func.now()),
        sa.Column('is_read', sa.Boolean(), server_default='false'),
        sa.Column('read_at', sa.DateTime(), nullable=True),
        sa.Column('client_request_id', sa.String(), nullable=True, unique=True),
    )

    # 9. Traffic Signal Junctions & Warning Board Events
    op.create_table(
        'traffic_signal_junctions',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('label', sa.String(), nullable=False),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('latitude', sa.Float(), nullable=False),
        sa.Column('longitude', sa.Float(), nullable=False),
        sa.Column('approach_radius_meters', sa.Integer(), server_default='180'),
        sa.Column('road_name', sa.String(), nullable=True),
        sa.Column('osm_node_id', sa.String(), nullable=True),
        sa.Column('status', sa.String(), server_default='idle'),
    )

    op.create_table(
        'warning_board_events',
        sa.Column('id', sa.String(), primary_key=True),
        sa.Column('board_id', sa.String(), nullable=False, index=True),
        sa.Column('journey_id', sa.String(), nullable=True),
        sa.Column('signal_id', sa.String(), nullable=True),
        sa.Column('action', sa.String(), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('direction', sa.String(), nullable=True),
        sa.Column('timestamp', sa.DateTime(), server_default=sa.func.now(), index=True),
        sa.Column('acknowledged', sa.Boolean(), server_default='true'),
    )

def downgrade() -> None:
    op.drop_table('warning_board_events')
    op.drop_table('traffic_signal_junctions')
    op.drop_table('incoming_case_notifications')
    op.drop_table('active_journeys')
    op.drop_table('hospital_facilities')
    op.drop_table('hospital_departments')
    op.drop_table('facilities')
    op.drop_table('departments')
    op.drop_table('hospital_profiles')
    op.drop_table('driver_profiles')
    op.drop_table('user_accounts')
