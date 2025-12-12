from sqlalchemy.orm import Session
from datetime import datetime, timedelta
import random

from app.database import SessionLocal, engine
from app.models import Base, User, UserRole, Source, Indicator, IndicatorType
from app.auth import get_password_hash


def drop_all_tables():
    
    Base.metadata.drop_all(bind=engine)


def create_tables():
    
    Base.metadata.create_all(bind=engine)


def create_users(db: Session):
    
    users = [
        User(
            email="admin@ecotrack.com",
            hashed_password=get_password_hash("admin123"),
            role=UserRole.ADMIN,
            is_active=1
        ),
        User(
            email="user@ecotrack.com",
            hashed_password=get_password_hash("user123"),
            role=UserRole.USER,
            is_active=1
        ),
        
    ]
    
    db.add_all(users)
    db.commit()
    print(f"Users created")


def create_sources(db: Session):
    print("Creating sources...")
    
    sources = [
        Source(
            name="OpenAQ",
            url="https://api.openaq.org",
            description="Real-time air quality data"
        ),
        Source(
            name="ADEME",
            url="https://data.ademe.fr",
            description="French environmental agency data"
        ),
        Source(
            name="Data.gouv",
            url="https://www.data.gouv.fr",
            description="French public data platform"
        ),
    ]
    
    db.add_all(sources)
    db.commit()
    print(f"Sources created")
    return sources



def init_database(reset: bool = False):
    db = SessionLocal()
    
    try:
        print("\nInitializing EcoTrack database\n")
        
        if reset:
            drop_all_tables()
        
        create_tables()
        
        create_users(db)
        sources = create_sources(db)

        
        print("\nDatabase initialized successfully!")
        print("\nTest credentials:")
        print("   Admin : admin@ecotrack.com / admin123")
        print("   User  : user@ecotrack.com / user123")
        print("\nStart API with : uvicorn app.main:app --reload")
        print("Documentation : http://localhost:8000/docs\n")
        
    except Exception as e:
        print(f"\nInitialization error : {e}\n")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    import sys
    
    reset = "--reset" in sys.argv
    
    if reset:
        confirm = input("Are you sure you want to reset the database? (yes/no) : ")
        if confirm.lower() != "yes":
            print("Cancelled")
            sys.exit(0)
    
    init_database(reset=reset)