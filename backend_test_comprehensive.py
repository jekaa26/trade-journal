#!/usr/bin/env python3
"""
Comprehensive Backend API Testing with Mock Authentication
Tests all backend endpoints including authenticated functionality
"""

import requests
import json
import sys
from datetime import datetime, timezone, timedelta
import uuid
import asyncio
import motor.motor_asyncio
import os
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables
ROOT_DIR = Path(__file__).parent / "backend"
load_dotenv(ROOT_DIR / '.env')

# Backend URL from frontend/.env
BASE_URL = "https://stock-tracker-269.preview.emergentagent.com/api"

class ComprehensiveBackendTester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = []
        self.mock_user_id = str(uuid.uuid4())
        self.mock_session_token = str(uuid.uuid4())
        
    def log_test(self, test_name, success, message, details=None):
        """Log test result"""
        result = {
            "test": test_name,
            "success": success,
            "message": message,
            "details": details or {}
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name} - {message}")
        if details and not success:
            print(f"   Details: {details}")
    
    async def setup_mock_user_session(self):
        """Create a mock user and session in the database for testing"""
        try:
            # Connect to MongoDB
            mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
            client = motor.motor_asyncio.AsyncIOMotorClient(mongo_url)
            db = client[os.environ.get('DB_NAME', 'test_database')]
            
            # Create mock user
            mock_user = {
                "id": self.mock_user_id,
                "email": "test@example.com",
                "name": "Test User",
                "picture": None,
                "created_at": datetime.now(timezone.utc)
            }
            
            # Insert or update user
            await db.users.replace_one({"id": self.mock_user_id}, mock_user, upsert=True)
            
            # Create mock session
            mock_session = {
                "session_token": self.mock_session_token,
                "user_id": self.mock_user_id,
                "expires_at": datetime.now(timezone.utc) + timedelta(hours=1),
                "created_at": datetime.now(timezone.utc)
            }
            
            # Insert or update session
            await db.sessions.replace_one({"session_token": self.mock_session_token}, mock_session, upsert=True)
            
            client.close()
            return True
            
        except Exception as e:
            print(f"Failed to setup mock user session: {e}")
            return False
    
    def test_authenticated_position_calculator(self):
        """Test position size calculator with authentication"""
        print("\n=== Testing Position Size Calculator (Authenticated) ===")
        
        # Set session token
        self.session.cookies.set('session_token', self.mock_session_token)
        
        # Test case 1: Basic calculation
        test_data = {
            "portfolio_size": 100000.0,
            "risk_percentage": 2.0,
            "entry_price": 100.0,
            "stop_loss_price": 95.0
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/calculate-position-size", json=test_data)
            if response.status_code == 200:
                data = response.json()
                expected_position = int(2000 / 5)  # (100000 * 0.02) / (100 - 95) = 400
                if data.get("position_size") == expected_position:
                    self.log_test("Position Calculator (Basic)", True, f"Correct calculation: {expected_position} shares", data)
                else:
                    self.log_test("Position Calculator (Basic)", False, f"Wrong calculation. Expected {expected_position}, got {data.get('position_size')}", data)
            else:
                self.log_test("Position Calculator (Basic)", False, f"Unexpected status {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Position Calculator (Basic)", False, f"Request failed: {str(e)}")
        
        # Test case 2: Hebrew text verification
        test_data_hebrew = {
            "portfolio_size": 50000.0,
            "risk_percentage": 3.0,
            "entry_price": 200.0,
            "stop_loss_price": 190.0
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/calculate-position-size", json=test_data_hebrew)
            if response.status_code == 200:
                data = response.json()
                if "calculation_details" in data and "גודל פוזיציה" in data["calculation_details"]:
                    self.log_test("Position Calculator (Hebrew)", True, "Hebrew text properly included in response")
                else:
                    self.log_test("Position Calculator (Hebrew)", False, "Hebrew text missing from calculation details", data)
            else:
                self.log_test("Position Calculator (Hebrew)", False, f"Unexpected status {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Position Calculator (Hebrew)", False, f"Request failed: {str(e)}")
        
        # Test case 3: Edge case - same entry and stop loss
        test_data_edge = {
            "portfolio_size": 50000.0,
            "risk_percentage": 1.0,
            "entry_price": 50.0,
            "stop_loss_price": 50.0
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/calculate-position-size", json=test_data_edge)
            if response.status_code == 400:
                self.log_test("Position Calculator (Edge Case)", True, "Correctly rejects same entry and stop loss prices")
            else:
                self.log_test("Position Calculator (Edge Case)", False, f"Expected 400 for edge case, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Position Calculator (Edge Case)", False, f"Request failed: {str(e)}")
    
    def test_authenticated_trade_management(self):
        """Test trade CRUD operations with authentication"""
        print("\n=== Testing Trade Management (Authenticated) ===")
        
        # Test create trade with Hebrew data
        trade_data = {
            "date": "2024-01-15",
            "time": "10:30",
            "asset": "אפל",  # Apple in Hebrew
            "quantity": 100,
            "order_type": "buy",
            "entry_price": 150.0,
            "commission": 5.0,
            "entry_reason": "פריצה טכנית מעל התנגדות",  # Technical breakout above resistance
            "profit_target": 160.0,
            "stop_loss": 145.0,
            "target_reasoning": "יעד טכני לפי פיבונאצ'י"  # Technical target according to Fibonacci
        }
        
        created_trade_id = None
        
        try:
            response = self.session.post(f"{BASE_URL}/trades", json=trade_data)
            if response.status_code == 200:
                data = response.json()
                created_trade_id = data.get("id")
                if data.get("asset") == "אפל" and data.get("entry_reason") == "פריצה טכנית מעל התנגדות":
                    self.log_test("Create Trade (Hebrew)", True, f"Successfully created trade with Hebrew data. ID: {created_trade_id}")
                else:
                    self.log_test("Create Trade (Hebrew)", False, "Hebrew data not preserved correctly", data)
            else:
                self.log_test("Create Trade (Hebrew)", False, f"Failed to create trade. Status: {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Create Trade (Hebrew)", False, f"Request failed: {str(e)}")
        
        # Test get trades
        try:
            response = self.session.get(f"{BASE_URL}/trades")
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Get Trades", True, f"Successfully retrieved {len(data)} trades")
                    # Check if our created trade is in the list
                    if created_trade_id and any(t.get("id") == created_trade_id for t in data):
                        self.log_test("Get Trades (Verification)", True, "Created trade found in trades list")
                    elif created_trade_id:
                        self.log_test("Get Trades (Verification)", False, "Created trade not found in trades list")
                else:
                    self.log_test("Get Trades", False, "Response is not a list", data)
            else:
                self.log_test("Get Trades", False, f"Failed to get trades. Status: {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Get Trades", False, f"Request failed: {str(e)}")
        
        # Test update trade (close trade with P&L calculation)
        if created_trade_id:
            update_data = {
                "exit_price": 155.0,
                "exit_reason": "יעד רווח הושג",  # Profit target reached
                "status": "closed",
                "emotional_score": 8,
                "emotional_state": "confident",
                "lessons_learned": "הפוזיציה עבדה כמתוכנן"  # Position worked as planned
            }
            
            try:
                response = self.session.put(f"{BASE_URL}/trades/{created_trade_id}", json=update_data)
                if response.status_code == 200:
                    data = response.json()
                    # Check P&L calculation: (155 - 150) * 100 - 5 = 495
                    expected_pnl = (155.0 - 150.0) * 100 - 5.0  # 495
                    if abs(data.get("result_amount", 0) - expected_pnl) < 0.01:
                        self.log_test("Update Trade (P&L)", True, f"Correct P&L calculation: {data.get('result_amount')}")
                    else:
                        self.log_test("Update Trade (P&L)", False, f"Wrong P&L. Expected {expected_pnl}, got {data.get('result_amount')}", data)
                else:
                    self.log_test("Update Trade (P&L)", False, f"Failed to update trade. Status: {response.status_code}", {"response": response.text})
            except Exception as e:
                self.log_test("Update Trade (P&L)", False, f"Request failed: {str(e)}")
        
        # Test get specific trade
        if created_trade_id:
            try:
                response = self.session.get(f"{BASE_URL}/trades/{created_trade_id}")
                if response.status_code == 200:
                    data = response.json()
                    if data.get("id") == created_trade_id:
                        self.log_test("Get Specific Trade", True, "Successfully retrieved specific trade")
                    else:
                        self.log_test("Get Specific Trade", False, "Wrong trade returned", data)
                else:
                    self.log_test("Get Specific Trade", False, f"Failed to get specific trade. Status: {response.status_code}", {"response": response.text})
            except Exception as e:
                self.log_test("Get Specific Trade", False, f"Request failed: {str(e)}")
    
    def test_authenticated_statistics(self):
        """Test statistics calculation with authenticated user"""
        print("\n=== Testing Statistics and Analytics (Authenticated) ===")
        
        try:
            response = self.session.get(f"{BASE_URL}/stats")
            if response.status_code == 200:
                data = response.json()
                required_fields = ["total_trades", "winning_trades", "losing_trades", "win_rate", "total_pnl", "average_win", "average_loss", "profit_factor"]
                
                if all(field in data for field in required_fields):
                    self.log_test("Statistics Structure", True, "All required statistics fields present")
                    
                    # Verify calculations make sense
                    if data["total_trades"] >= 0 and data["win_rate"] >= 0 and data["win_rate"] <= 100:
                        self.log_test("Statistics Values", True, f"Statistics values are reasonable: {data['total_trades']} trades, {data['win_rate']:.1f}% win rate")
                    else:
                        self.log_test("Statistics Values", False, "Statistics values seem incorrect", data)
                else:
                    missing_fields = [f for f in required_fields if f not in data]
                    self.log_test("Statistics Structure", False, f"Missing fields: {missing_fields}", data)
            else:
                self.log_test("Statistics", False, f"Failed to get statistics. Status: {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Statistics", False, f"Request failed: {str(e)}")
    
    def test_authenticated_dashboard(self):
        """Test dashboard data aggregation"""
        print("\n=== Testing Dashboard Data (Authenticated) ===")
        
        try:
            response = self.session.get(f"{BASE_URL}/dashboard")
            if response.status_code == 200:
                data = response.json()
                required_sections = ["open_trades", "recent_trades", "statistics"]
                
                if all(section in data for section in required_sections):
                    self.log_test("Dashboard Structure", True, "All required dashboard sections present")
                    
                    # Verify data types
                    if (isinstance(data["open_trades"], list) and 
                        isinstance(data["recent_trades"], list) and 
                        isinstance(data["statistics"], dict)):
                        self.log_test("Dashboard Data Types", True, f"Correct data types: {len(data['open_trades'])} open, {len(data['recent_trades'])} recent trades")
                    else:
                        self.log_test("Dashboard Data Types", False, "Incorrect data types in dashboard response", data)
                else:
                    missing_sections = [s for s in required_sections if s not in data]
                    self.log_test("Dashboard Structure", False, f"Missing sections: {missing_sections}", data)
            else:
                self.log_test("Dashboard", False, f"Failed to get dashboard. Status: {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Dashboard", False, f"Request failed: {str(e)}")
    
    def test_user_authentication_flow(self):
        """Test user authentication endpoints"""
        print("\n=== Testing User Authentication Flow ===")
        
        try:
            response = self.session.get(f"{BASE_URL}/auth/me")
            if response.status_code == 200:
                data = response.json()
                if data.get("email") == "test@example.com" and data.get("name") == "Test User":
                    self.log_test("Get Current User", True, "Successfully retrieved authenticated user info")
                else:
                    self.log_test("Get Current User", False, "Wrong user data returned", data)
            else:
                self.log_test("Get Current User", False, f"Failed to get user info. Status: {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Get Current User", False, f"Request failed: {str(e)}")
    
    async def run_all_tests(self):
        """Run all comprehensive backend tests"""
        print("🚀 Starting Comprehensive Backend API Testing (With Authentication)")
        print(f"📍 Testing against: {BASE_URL}")
        print("=" * 70)
        
        # Setup mock user session
        print("🔧 Setting up mock user session...")
        if not await self.setup_mock_user_session():
            print("❌ Failed to setup mock user session. Exiting.")
            return []
        
        print("✅ Mock user session created successfully")
        
        # Run all test suites
        self.test_user_authentication_flow()
        self.test_authenticated_position_calculator()
        self.test_authenticated_trade_management()
        self.test_authenticated_statistics()
        self.test_authenticated_dashboard()
        
        # Summary
        print("\n" + "=" * 70)
        print("📊 COMPREHENSIVE TEST SUMMARY")
        print("=" * 70)
        
        total_tests = len(self.test_results)
        passed_tests = len([r for r in self.test_results if r["success"]])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"✅ Passed: {passed_tests}")
        print(f"❌ Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if failed_tests > 0:
            print(f"\n🔍 FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"   • {result['test']}: {result['message']}")
        
        return self.test_results

async def main():
    tester = ComprehensiveBackendTester()
    results = await tester.run_all_tests()
    
    # Exit with error code if any critical tests failed
    critical_failures = [r for r in results if not r["success"] and "Request failed" in r["message"]]
    if critical_failures:
        print(f"\n⚠️  {len(critical_failures)} critical failures detected")
        sys.exit(1)
    else:
        print(f"\n✅ All comprehensive tests completed")
        sys.exit(0)

if __name__ == "__main__":
    asyncio.run(main())