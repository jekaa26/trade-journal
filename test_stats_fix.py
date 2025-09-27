#!/usr/bin/env python3
"""
Quick test for statistics endpoint fix
"""

import requests
import json
import asyncio
import motor.motor_asyncio
import os
from datetime import datetime, timezone, timedelta
import uuid
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables
ROOT_DIR = Path(__file__).parent / "backend"
load_dotenv(ROOT_DIR / '.env')

BASE_URL = "https://stock-tracker-269.preview.emergentagent.com/api"

async def test_stats_fix():
    # Create mock session with Authorization header instead of cookie
    mock_user_id = str(uuid.uuid4())
    mock_session_token = str(uuid.uuid4())
    
    try:
        # Connect to MongoDB and create mock data
        mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
        client = motor.motor_asyncio.AsyncIOMotorClient(mongo_url)
        db = client[os.environ.get('DB_NAME', 'test_database')]
        
        # Create mock user
        mock_user = {
            "id": mock_user_id,
            "email": "statstest@example.com",
            "name": "Stats Test User",
            "picture": None,
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.replace_one({"id": mock_user_id}, mock_user, upsert=True)
        
        # Create mock session
        mock_session = {
            "session_token": mock_session_token,
            "user_id": mock_user_id,
            "expires_at": datetime.now(timezone.utc) + timedelta(hours=1),
            "created_at": datetime.now(timezone.utc)
        }
        await db.sessions.replace_one({"session_token": mock_session_token}, mock_session, upsert=True)
        
        client.close()
        
        # Test with Authorization header
        headers = {"Authorization": f"Bearer {mock_session_token}"}
        
        print("Testing /auth/me with Authorization header...")
        response = requests.get(f"{BASE_URL}/auth/me", headers=headers)
        print(f"Auth status: {response.status_code}")
        if response.status_code == 200:
            print(f"User data: {response.json()}")
        
        print("\nTesting /stats endpoint...")
        response = requests.get(f"{BASE_URL}/stats", headers=headers)
        print(f"Stats status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"Stats data: {json.dumps(data, indent=2)}")
            print("✅ Statistics endpoint working!")
        else:
            print(f"❌ Stats failed: {response.text}")
        
        print("\nTesting /dashboard endpoint...")
        response = requests.get(f"{BASE_URL}/dashboard", headers=headers)
        print(f"Dashboard status: {response.status_code}")
        if response.status_code == 200:
            print("✅ Dashboard endpoint working!")
        else:
            print(f"❌ Dashboard failed: {response.text}")
            
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(test_stats_fix())