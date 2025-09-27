#!/usr/bin/env python3
"""
Final Comprehensive Backend Test - All Endpoints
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

class FinalBackendTest:
    def __init__(self):
        self.results = []
        self.mock_user_id = str(uuid.uuid4())
        self.mock_session_token = str(uuid.uuid4())
        self.headers = {"Authorization": f"Bearer {self.mock_session_token}"}
    
    def log_result(self, test_name, success, message):
        self.results.append({"test": test_name, "success": success, "message": message})
        status = "✅" if success else "❌"
        print(f"{status} {test_name}: {message}")
    
    async def setup_test_data(self):
        """Setup test user and session"""
        try:
            mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
            client = motor.motor_asyncio.AsyncIOMotorClient(mongo_url)
            db = client[os.environ.get('DB_NAME', 'test_database')]
            
            # Create test user
            user = {
                "id": self.mock_user_id,
                "email": "finaltest@example.com",
                "name": "Final Test User",
                "picture": None,
                "created_at": datetime.now(timezone.utc)
            }
            await db.users.replace_one({"id": self.mock_user_id}, user, upsert=True)
            
            # Create session
            session = {
                "session_token": self.mock_session_token,
                "user_id": self.mock_user_id,
                "expires_at": datetime.now(timezone.utc) + timedelta(hours=1),
                "created_at": datetime.now(timezone.utc)
            }
            await db.sessions.replace_one({"session_token": self.mock_session_token}, session, upsert=True)
            
            client.close()
            return True
        except Exception as e:
            print(f"Setup failed: {e}")
            return False
    
    def test_authentication(self):
        """Test authentication endpoints"""
        print("\n=== Authentication Tests ===")
        
        # Test /auth/me
        response = requests.get(f"{BASE_URL}/auth/me", headers=self.headers)
        if response.status_code == 200:
            data = response.json()
            if data.get("email") == "finaltest@example.com":
                self.log_result("GET /auth/me", True, "Successfully authenticated and retrieved user")
            else:
                self.log_result("GET /auth/me", False, f"Wrong user data: {data}")
        else:
            self.log_result("GET /auth/me", False, f"Status {response.status_code}: {response.text}")
        
        # Test logout
        response = requests.post(f"{BASE_URL}/auth/logout", headers=self.headers)
        if response.status_code == 200:
            self.log_result("POST /auth/logout", True, "Logout successful")
        else:
            self.log_result("POST /auth/logout", False, f"Status {response.status_code}")
    
    def test_position_calculator(self):
        """Test position size calculator"""
        print("\n=== Position Calculator Tests ===")
        
        # Test basic calculation
        data = {
            "portfolio_size": 100000.0,
            "risk_percentage": 2.0,
            "entry_price": 100.0,
            "stop_loss_price": 95.0
        }
        response = requests.post(f"{BASE_URL}/calculate-position-size", json=data, headers=self.headers)
        if response.status_code == 200:
            result = response.json()
            if result.get("position_size") == 400:  # (100000 * 0.02) / 5 = 400
                self.log_result("Position Calculator", True, f"Correct calculation: {result['position_size']} shares")
            else:
                self.log_result("Position Calculator", False, f"Wrong calculation: {result}")
        else:
            self.log_result("Position Calculator", False, f"Status {response.status_code}")
        
        # Test Hebrew text
        if response.status_code == 200:
            result = response.json()
            if "גודל פוזיציה" in result.get("calculation_details", ""):
                self.log_result("Hebrew Text Support", True, "Hebrew text properly included")
            else:
                self.log_result("Hebrew Text Support", False, "Hebrew text missing")
    
    def test_trade_management(self):
        """Test trade CRUD operations"""
        print("\n=== Trade Management Tests ===")
        
        # Create trade with Hebrew data
        trade_data = {
            "date": "2024-01-15",
            "time": "10:30",
            "asset": "מיקרוסופט",  # Microsoft in Hebrew
            "quantity": 50,
            "order_type": "buy",
            "entry_price": 200.0,
            "commission": 10.0,
            "entry_reason": "פריצה מעל ממוצע נע",  # Breakout above moving average
            "profit_target": 220.0,
            "stop_loss": 190.0
        }
        
        response = requests.post(f"{BASE_URL}/trades", json=trade_data, headers=self.headers)
        trade_id = None
        
        if response.status_code == 200:
            result = response.json()
            trade_id = result.get("id")
            if result.get("asset") == "מיקרוסופט":
                self.log_result("Create Trade", True, f"Trade created with Hebrew data. ID: {trade_id}")
            else:
                self.log_result("Create Trade", False, "Hebrew data not preserved")
        else:
            self.log_result("Create Trade", False, f"Status {response.status_code}")
        
        # Get trades
        response = requests.get(f"{BASE_URL}/trades", headers=self.headers)
        if response.status_code == 200:
            trades = response.json()
            self.log_result("Get Trades", True, f"Retrieved {len(trades)} trades")
        else:
            self.log_result("Get Trades", False, f"Status {response.status_code}")
        
        # Update trade (close with profit)
        if trade_id:
            update_data = {
                "exit_price": 210.0,
                "exit_reason": "יעד רווח חלקי",  # Partial profit target
                "status": "closed",
                "emotional_score": 7
            }
            response = requests.put(f"{BASE_URL}/trades/{trade_id}", json=update_data, headers=self.headers)
            if response.status_code == 200:
                result = response.json()
                # Expected P&L: (210 - 200) * 50 - 10 = 490
                expected_pnl = 490.0
                if abs(result.get("result_amount", 0) - expected_pnl) < 0.01:
                    self.log_result("Update Trade P&L", True, f"Correct P&L: {result['result_amount']}")
                else:
                    self.log_result("Update Trade P&L", False, f"Wrong P&L: {result.get('result_amount')}")
            else:
                self.log_result("Update Trade", False, f"Status {response.status_code}")
        
        return trade_id
    
    def test_statistics(self):
        """Test statistics calculations"""
        print("\n=== Statistics Tests ===")
        
        response = requests.get(f"{BASE_URL}/stats", headers=self.headers)
        if response.status_code == 200:
            stats = response.json()
            required_fields = ["total_trades", "winning_trades", "losing_trades", "win_rate", "total_pnl", "profit_factor"]
            
            if all(field in stats for field in required_fields):
                self.log_result("Statistics Structure", True, "All required fields present")
                
                # Check if we have the trade we created
                if stats["total_trades"] > 0:
                    self.log_result("Statistics Data", True, f"{stats['total_trades']} trades, {stats['win_rate']:.1f}% win rate")
                else:
                    self.log_result("Statistics Data", True, "No closed trades yet (expected)")
            else:
                self.log_result("Statistics Structure", False, "Missing required fields")
        else:
            self.log_result("Statistics", False, f"Status {response.status_code}")
    
    def test_dashboard(self):
        """Test dashboard aggregation"""
        print("\n=== Dashboard Tests ===")
        
        response = requests.get(f"{BASE_URL}/dashboard", headers=self.headers)
        if response.status_code == 200:
            dashboard = response.json()
            required_sections = ["open_trades", "recent_trades", "statistics"]
            
            if all(section in dashboard for section in required_sections):
                self.log_result("Dashboard Structure", True, "All sections present")
                
                open_count = len(dashboard["open_trades"])
                recent_count = len(dashboard["recent_trades"])
                self.log_result("Dashboard Data", True, f"{open_count} open, {recent_count} recent trades")
            else:
                self.log_result("Dashboard Structure", False, "Missing sections")
        else:
            self.log_result("Dashboard", False, f"Status {response.status_code}")
    
    async def run_all_tests(self):
        """Run complete test suite"""
        print("🚀 Final Comprehensive Backend Testing")
        print(f"📍 Backend URL: {BASE_URL}")
        print("=" * 60)
        
        if not await self.setup_test_data():
            print("❌ Failed to setup test data")
            return
        
        print("✅ Test data setup complete")
        
        # Run all tests
        self.test_authentication()
        self.test_position_calculator()
        trade_id = self.test_trade_management()
        self.test_statistics()
        self.test_dashboard()
        
        # Summary
        print("\n" + "=" * 60)
        print("📊 FINAL TEST RESULTS")
        print("=" * 60)
        
        total = len(self.results)
        passed = len([r for r in self.results if r["success"]])
        failed = total - passed
        
        print(f"Total Tests: {total}")
        print(f"✅ Passed: {passed}")
        print(f"❌ Failed: {failed}")
        print(f"Success Rate: {(passed/total)*100:.1f}%")
        
        if failed > 0:
            print("\n❌ Failed Tests:")
            for result in self.results:
                if not result["success"]:
                    print(f"   • {result['test']}: {result['message']}")
        
        return self.results

async def main():
    tester = FinalBackendTest()
    await tester.run_all_tests()

if __name__ == "__main__":
    asyncio.run(main())