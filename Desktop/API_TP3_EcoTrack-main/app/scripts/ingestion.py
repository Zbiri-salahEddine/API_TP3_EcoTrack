import requests
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import Source, Zone, Indicator, User, IndicatorType
from app.auth import get_password_hash


CITIES = [
    {"name": "Paris", "postal_code": "75000", "lat": 48.8566, "lon": 2.3522},
    {"name": "Lyon", "postal_code": "69000", "lat": 45.7640, "lon": 4.8357},
    {"name": "Marseille", "postal_code": "13000", "lat": 43.2965, "lon": 5.3698},
    {"name": "Toulouse", "postal_code": "31000", "lat": 43.6047, "lon": 1.4442},
    {"name": "Bordeaux", "postal_code": "33000", "lat": 44.8378, "lon": -0.5792},
]


def get_or_create_source(db: Session, name: str, url: str, description: str) -> Source:
    source = db.query(Source).filter(Source.name == name).first()
    if not source:
        source = Source(name=name, url=url, description=description)
        db.add(source)
        db.commit()
        db.refresh(source)
    return source


def get_or_create_zone(db: Session, name: str, postal_code: str = None,
                       lat: float = None, lon: float = None) -> Zone:
    zone = db.query(Zone).filter(Zone.name == name).first()
    if not zone:
        zone = Zone(name=name, postal_code=postal_code, latitude=lat, longitude=lon)
        db.add(zone)
        db.commit()
        db.refresh(zone)
    return zone


def get_or_create_user(db: Session, email: str, password: str, role: str) -> User:
    user = db.query(User).filter(User.email == email).first()
    if not user:
        user = User(
            email=email,
            hashed_password=get_password_hash(password),
            role=role,
            is_active=True
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        print(f"   User created: {email} / {password}")
    else:
        print(f"   User exists: {email}")
    return user


# ============== SEED USERS & ZONES ==============
def seed_users(db: Session):
    print("\nCreating users...")
    get_or_create_user(db, "admin@ecotrack.com", "admin123", "admin")
    get_or_create_user(db, "user@ecotrack.com", "user123", "user")


def seed_zones(db: Session) -> list[Zone]:
    print("\nCreating zones...")
    zones = []
    for city in CITIES:
        zone = get_or_create_zone(
            db, city["name"], city["postal_code"], city["lat"], city["lon"]
        )
        zones.append(zone)
    print(f"   {len(zones)} zones created/verified")
    return zones


# ============== OPENAQ: AIR QUALITY ==============
def ingest_openaq_data(db: Session, zones: list[Zone]):
    print("\nIngesting OpenAQ (air quality)...")

    source = get_or_create_source(
        db,
        name="OpenAQ",
        url="https://api.openaq.org/v2/",
        description="Global real-time air quality data"
    )

    count = 0
    for zone in zones:
        if not zone.latitude or not zone.longitude:
            continue

        try:
            url = "https://api.openaq.org/v2/latest"
            params = {
                "limit": 5,
                "coordinates": f"{zone.latitude},{zone.longitude}",
                "radius": 25000  # 25km
            }
            headers = {"Accept": "application/json"}

            response = requests.get(url, params=params, headers=headers, timeout=15)
            response.raise_for_status()
            data = response.json()

            for result in data.get("results", []):
                for measurement in result.get("measurements", []):
                    param = measurement.get("parameter", "").lower()
                    
                    if param in ["pm25", "pm10", "no2", "o3", "co", "so2"]:
                        indicator = Indicator(
                            type=IndicatorType.AIR_QUALITY,
                            value=measurement.get("value"),
                            unit=measurement.get("unit"),
                            timestamp=datetime.fromisoformat(
                                measurement.get("lastUpdated").replace("Z", "+00:00")
                            ),
                            extra_data=f'{{"parameter": "{param}"}}',
                            source_id=source.id,
                            zone_id=zone.id
                        )
                        db.add(indicator)
                        count += 1

            db.commit()

        except requests.exceptions.RequestException as e:
            print(f"   Error for {zone.name}: {e}")
            continue

    print(f"   {count} air quality indicators added")


# ============== OPEN-METEO: WEATHER HISTORY ==============
def ingest_openmeteo_data(db: Session, zones: list[Zone]):
    print("\nIngesting Open-Meteo (weather)...")

    source = get_or_create_source(
        db,
        name="Open-Meteo",
        url="https://open-meteo.com/",
        description="Open-source weather API with historical data"
    )

    # Last 7 days
    end_date = datetime.utcnow().date()
    start_date = end_date - timedelta(days=7)

    count = 0
    for zone in zones:
        if not zone.latitude or not zone.longitude:
            continue

        try:
            url = "https://api.open-meteo.com/v1/forecast"
            params = {
                "latitude": zone.latitude,
                "longitude": zone.longitude,
                "hourly": "temperature_2m,relative_humidity_2m",
                "start_date": start_date.isoformat(),
                "end_date": end_date.isoformat(),
                "timezone": "Europe/Paris"
            }

            response = requests.get(url, params=params, timeout=15)
            response.raise_for_status()
            data = response.json()

            hourly = data.get("hourly", {})
            times = hourly.get("time", [])
            temps = hourly.get("temperature_2m", [])
            humidity = hourly.get("relative_humidity_2m", [])

            for i in range(0, len(times), 6):
                timestamp = datetime.fromisoformat(times[i])

                if i < len(temps) and temps[i] is not None:
                    indicator = Indicator(
                        type=IndicatorType.AIR_QUALITY,
                        value=temps[i],
                        unit="°C",
                        timestamp=timestamp,
                        extra_data='{"parameter": "temperature"}',
                        source_id=source.id,
                        zone_id=zone.id
                    )
                    db.add(indicator)
                    count += 1

                if i < len(humidity) and humidity[i] is not None:
                    indicator = Indicator(
                        type=IndicatorType.AIR_QUALITY,
                        value=humidity[i],
                        unit="%",
                        timestamp=timestamp,
                        extra_data='{"parameter": "humidity"}',
                        source_id=source.id,
                        zone_id=zone.id
                    )
                    db.add(indicator)
                    count += 1

            db.commit()

        except requests.exceptions.RequestException as e:
            print(f"   Error for {zone.name}: {e}")
            continue

    print(f"   {count} weather indicators added")


# ============== ADEME: ENERGY & CO2 (SIMULATED) ==============
def ingest_energy_data(db: Session, zones: list[Zone]):
    print("\nIngesting ADEME (energy/CO2)...")

    source = get_or_create_source(
        db,
        name="ADEME",
        url="https://data.ademe.fr/",
        description="French environmental data (simulated)"
    )

    # Realistic factors by city (average energy consumption kWh/resident/day)
    city_factors = {
        "Paris": {"energy": 12.5, "co2": 4.2},
        "Lyon": {"energy": 11.8, "co2": 3.9},
        "Marseille": {"energy": 10.2, "co2": 3.5},
        "Toulouse": {"energy": 11.0, "co2": 3.7},
        "Bordeaux": {"energy": 10.8, "co2": 3.6},
    }

    count = 0
    import random

    for zone in zones:
        factors = city_factors.get(zone.name, {"energy": 11.0, "co2": 3.8})

        for days_ago in range(30):
            timestamp = datetime.utcnow() - timedelta(days=days_ago)
            
            # Seasonal and random variation
            variation = 1 + (random.random() - 0.5) * 0.3

            # Energy consumption
            energy = Indicator(
                type=IndicatorType.ENERGY,
                value=round(factors["energy"] * variation * 1000, 2),
                unit="kWh",
                timestamp=timestamp,
                extra_data='{"sector": "residential", "source": "estimation"}',
                source_id=source.id,
                zone_id=zone.id
            )
            db.add(energy)

            # CO2 emissions
            co2 = Indicator(
                type=IndicatorType.CO2,
                value=round(factors["co2"] * variation * 1000, 2),
                unit="kg CO2",
                timestamp=timestamp,
                extra_data='{"sector": "transport+residential", "source": "estimation"}',
                source_id=source.id,
                zone_id=zone.id
            )
            db.add(co2)
            count += 2

    db.commit()
    print(f"   {count} energy/CO2 indicators added")


# ============== WASTE (SIMULATED) ==============
def ingest_waste_data(db: Session, zones: list[Zone]):
    print("\nIngesting waste data...")

    source = get_or_create_source(
        db,
        name="Data.gouv",
        url="https://www.data.gouv.fr/",
        description="French open data platform"
    )

    import random
    count = 0

    for zone in zones:
        # Données hebdomadaires sur 4 semaines
        for weeks_ago in range(4):
            timestamp = datetime.utcnow() - timedelta(weeks=weeks_ago)
            
            waste = Indicator(
                type=IndicatorType.WASTE,
                value=round(random.uniform(150, 350), 2),
                unit="tonnes",
                timestamp=timestamp,
                extra_data='{"type": "ordures_menageres", "source": "estimation"}',
                source_id=source.id,
                zone_id=zone.id
            )
            db.add(waste)
            count += 1

    db.commit()
    print(f"   {count} waste indicators added")


# ============== POINT D'ENTRÉE ==============
def run_ingestion():
    db = SessionLocal()

    try:
        print("\n" + "=" * 55)
        print("ECOTRACK - DATA INGESTION")
        print("=" * 55)

        seed_users(db)
        zones = seed_zones(db)
        ingest_openaq_data(db, zones)
        ingest_openmeteo_data(db, zones)
        ingest_energy_data(db, zones)
        ingest_waste_data(db, zones)

        total = db.query(Indicator).count()
        print("\n" + "=" * 55)
        print("INGESTION COMPLETED SUCCESSFULLY!")
        print("=" * 55)
        print(f"\nTotal indicators in database: {total}")
        print("\nAvailable accounts:")
        print("   Admin: admin@ecotrack.com / admin123")
        print("   User:  user@ecotrack.com / user123")
        print("\nStart API: uvicorn app.main:app --reload\n")

    except Exception as e:
        print(f"\nIngestion error: {e}")
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    run_ingestion()