"""
Integration tests for EcoTrack API
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from datetime import datetime, timedelta

from app.main import app
from app.database import Base, get_db
from app.models import User, UserRole, Zone, Source, Indicator, IndicatorType
from app.auth import get_password_hash

# In-memory test database
SQLALCHEMY_DATABASE_URL = "sqlite:///./test.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
client = TestClient(app)


@pytest.fixture(scope="function")
def setup_database():
    """Create and clean test database before each test"""
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def db_session(setup_database):
    """Provide database session for tests"""
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def test_user(db_session):
    """Create test user"""
    user = User(
        email="test@example.com",
        hashed_password=get_password_hash("password123"),
        role=UserRole.USER,
        is_active=1
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


@pytest.fixture
def test_admin(db_session):
    """Create test admin"""
    admin = User(
        email="admin@example.com",
        hashed_password=get_password_hash("admin123"),
        role=UserRole.ADMIN,
        is_active=1
    )
    db_session.add(admin)
    db_session.commit()
    db_session.refresh(admin)
    return admin


@pytest.fixture
def test_zone(db_session):
    """Create test zone"""
    zone = Zone(name="Paris", postal_code="75000", latitude=48.8566, longitude=2.3522)
    db_session.add(zone)
    db_session.commit()
    db_session.refresh(zone)
    return zone


@pytest.fixture
def test_source(db_session):
    """Create test source"""
    source = Source(name="TestSource", url="https://test.com", description="Test")
    db_session.add(source)
    db_session.commit()
    db_session.refresh(source)
    return source


@pytest.fixture
def user_token(test_user):
    """Generate token for user"""
    response = client.post(
        "/auth/login",
        json={"email": "test@example.com", "password": "password123"}
    )
    return response.json()["access_token"]


@pytest.fixture
def admin_token(test_admin):
    """Generate token for admin"""
    response = client.post(
        "/auth/login",
        json={"email": "admin@example.com", "password": "admin123"}
    )
    return response.json()["access_token"]


# ==================== AUTH TESTS ====================

def test_register_user(setup_database):
    """Test new user registration"""
    response = client.post(
        "/auth/register",
        json={
            "email": "newuser@example.com",
            "password": "secure123",
            "role": "user"
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "newuser@example.com"
    assert data["role"] == "user"


def test_register_duplicate_email(test_user):
    """Test registration with duplicate email"""
    response = client.post(
        "/auth/register",
        json={
            "email": "test@example.com",
            "password": "password123",
            "role": "user"
        }
    )
    assert response.status_code == 400


def test_login_success(test_user):
    """Test successful login"""
    response = client.post(
        "/auth/login",
        json={"email": "test@example.com", "password": "password123"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_wrong_password(test_user):
    """Test login with wrong password"""
    response = client.post(
        "/auth/login",
        json={"email": "test@example.com", "password": "wrongpassword"}
    )
    assert response.status_code == 401


# ==================== USERS TESTS ====================

def test_get_users_as_admin(test_user, test_admin, admin_token):
    """Test retrieving users list as admin"""
    response = client.get(
        "/users/",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 2


def test_get_users_as_user_forbidden(test_user, user_token):
    """Test access denied for non-admin user"""
    response = client.get(
        "/users/",
        headers={"Authorization": f"Bearer {user_token}"}
    )
    assert response.status_code == 403


def test_update_user_role(test_user, admin_token):
    """Test updating user role"""
    response = client.put(
        f"/users/{test_user.id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"role": "admin"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["role"] == "admin"


# ==================== INDICATORS TESTS ====================

def test_create_indicator_as_admin(test_zone, test_source, admin_token):
    """Test creating indicator as admin"""
    response = client.post(
        "/indicators/",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "type": "air_quality",
            "value": 25.5,
            "unit": "µg/m³",
            "timestamp": datetime.utcnow().isoformat(),
            "zone_id": test_zone.id,
            "source_id": test_source.id
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert data["value"] == 25.5
    assert data["type"] == "air_quality"


def test_create_indicator_as_user_forbidden(test_zone, test_source, user_token):
    """Test création interdite pour utilisateur simple"""
    response = client.post(
        "/indicators/",
        headers={"Authorization": f"Bearer {user_token}"},
        json={
            "type": "air_quality",
            "value": 25.5,
            "unit": "µg/m³",
            "timestamp": datetime.utcnow().isoformat(),
            "zone_id": test_zone.id,
            "source_id": test_source.id
        }
    )
    assert response.status_code == 403


def test_get_indicators_with_filters(db_session, test_zone, test_source, user_token):
    """Test récupération avec filtres"""
    # Créer des indicateurs de test
    for i in range(5):
        indicator = Indicator(
            type=IndicatorType.CO2,
            value=100 + i * 10,
            unit="kg",
            timestamp=datetime.utcnow() - timedelta(days=i),
            zone_id=test_zone.id,
            source_id=test_source.id
        )
        db_session.add(indicator)
    db_session.commit()
    
    # Test filtre par type
    response = client.get(
        "/indicators/?type=co2",
        headers={"Authorization": f"Bearer {user_token}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 5
    assert all(item["type"] == "co2" for item in data)


def test_get_indicators_pagination(db_session, test_zone, test_source, user_token):
    """Test pagination"""
    # Créer 15 indicateurs
    for i in range(15):
        indicator = Indicator(
            type=IndicatorType.ENERGY,
            value=100,
            unit="kWh",
            timestamp=datetime.utcnow(),
            zone_id=test_zone.id,
            source_id=test_source.id
        )
        db_session.add(indicator)
    db_session.commit()
    
    # Première page
    response = client.get(
        "/indicators/?skip=0&limit=10",
        headers={"Authorization": f"Bearer {user_token}"}
    )
    assert response.status_code == 200
    assert len(response.json()) == 10
    
    # Deuxième page
    response = client.get(
        "/indicators/?skip=10&limit=10",
        headers={"Authorization": f"Bearer {user_token}"}
    )
    assert response.status_code == 200
    assert len(response.json()) == 5


# ==================== TESTS STATS ====================

def test_get_averages(db_session, test_zone, test_source, user_token):
    """Test calcul des moyennes"""
    # Créer des indicateurs
    for i in range(10):
        indicator = Indicator(
            type=IndicatorType.AIR_QUALITY,
            value=20 + i,
            unit="µg/m³",
            timestamp=datetime.utcnow(),
            zone_id=test_zone.id,
            source_id=test_source.id
        )
        db_session.add(indicator)
    db_session.commit()
    
    response = client.get(
        "/stats/averages?type=air_quality",
        headers={"Authorization": f"Bearer {user_token}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) > 0
    assert data[0]["average_value"] == 24.5  # Moyenne de 20 à 29


def test_get_trend(db_session, test_zone, test_source, user_token):
    """Test récupération des tendances"""
    # Créer des indicateurs sur plusieurs jours
    for i in range(5):
        indicator = Indicator(
            type=IndicatorType.CO2,
            value=100 + i * 10,
            unit="kg",
            timestamp=datetime.utcnow() - timedelta(days=i),
            zone_id=test_zone.id,
            source_id=test_source.id
        )
        db_session.add(indicator)
    db_session.commit()
    
    response = client.get(
        "/stats/trend?type=co2&period=daily",
        headers={"Authorization": f"Bearer {user_token}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert len(data) > 0


# ==================== TESTS ROUTE PROTECTION ====================

def test_access_without_token():
    """Test accès sans token"""
    response = client.get("/indicators/")
    assert response.status_code == 401


def test_access_with_invalid_token():
    """Test accès avec token invalide"""
    response = client.get(
        "/indicators/",
        headers={"Authorization": "Bearer invalid_token"}
    )
    assert response.status_code == 401