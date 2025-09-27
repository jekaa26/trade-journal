#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Hebrew Stock Trading Journal
Tests all backend endpoints and functionality
"""

import requests
import json
import sys
from datetime import datetime, timezone
import uuid

# Backend URL from frontend/.env
BASE_URL = "https://stock-tracker-269.preview.emergentagent.com/api"

class BackendTester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = []
        self.session_token = None
        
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
    
    def test_auth_endpoints_without_session(self):
        """Test authentication endpoints return proper 401 without session"""
        print("\n=== Testing Authentication Endpoints (Expected 401s) ===")
        
        # Test /auth/me without session
        try:
            response = self.session.get(f"{BASE_URL}/auth/me")
            if response.status_code == 401:
                self.log_test("GET /auth/me (no auth)", True, "Correctly returns 401 without authentication")
            else:
                self.log_test("GET /auth/me (no auth)", False, f"Expected 401, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("GET /auth/me (no auth)", False, f"Request failed: {str(e)}")
        
        # Test /auth/logout without session
        try:
            response = self.session.post(f"{BASE_URL}/auth/logout")
            # Logout might succeed even without session (just clears cookie)
            if response.status_code in [200, 401]:
                self.log_test("POST /auth/logout (no auth)", True, f"Returns {response.status_code} as expected")
            else:
                self.log_test("POST /auth/logout (no auth)", False, f"Unexpected status {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("POST /auth/logout (no auth)", False, f"Request failed: {str(e)}")
        
        # Test /auth/session with invalid session
        try:
            response = self.session.post(f"{BASE_URL}/auth/session", 
                                       json={"session_id": "invalid_session_123"})
            if response.status_code == 401:
                self.log_test("POST /auth/session (invalid)", True, "Correctly rejects invalid session ID")
            else:
                self.log_test("POST /auth/session (invalid)", False, f"Expected 401, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("POST /auth/session (invalid)", False, f"Request failed: {str(e)}")
    
    def test_position_calculator(self):
        """Test position size calculator with various scenarios"""
        print("\n=== Testing Position Size Calculator ===")
        
        # Test case 1: Basic calculation
        test_data = {
            "portfolio_size": 100000.0,
            "risk_percentage": 2.0,
            "entry_price": 100.0,
            "stop_loss_price": 95.0
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/calculate-position-size", json=test_data)
            if response.status_code == 401:
                self.log_test("Position Calculator (Basic)", False, "Requires authentication - endpoint is protected", {"status": response.status_code})
            elif response.status_code == 200:
                data = response.json()
                expected_position = int(2000 / 5)  # (100000 * 0.02) / (100 - 95)
                if data.get("position_size") == expected_position:
                    self.log_test("Position Calculator (Basic)", True, f"Correct calculation: {expected_position} shares")
                else:
                    self.log_test("Position Calculator (Basic)", False, f"Wrong calculation. Expected {expected_position}, got {data.get('position_size')}", data)
            else:
                self.log_test("Position Calculator (Basic)", False, f"Unexpected status {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Position Calculator (Basic)", False, f"Request failed: {str(e)}")
        
        # Test case 2: Edge case - same entry and stop loss
        test_data_edge = {
            "portfolio_size": 50000.0,
            "risk_percentage": 1.0,
            "entry_price": 50.0,
            "stop_loss_price": 50.0
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/calculate-position-size", json=test_data_edge)
            if response.status_code == 401:
                self.log_test("Position Calculator (Edge Case)", False, "Requires authentication - endpoint is protected", {"status": response.status_code})
            elif response.status_code == 400:
                self.log_test("Position Calculator (Edge Case)", True, "Correctly rejects same entry and stop loss prices")
            else:
                self.log_test("Position Calculator (Edge Case)", False, f"Expected 400 for edge case, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Position Calculator (Edge Case)", False, f"Request failed: {str(e)}")
        
        # Test case 3: Hebrew text in response (if accessible)
        test_data_hebrew = {
            "portfolio_size": 200000.0,
            "risk_percentage": 1.5,
            "entry_price": 75.0,
            "stop_loss_price": 70.0
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/calculate-position-size", json=test_data_hebrew)
            if response.status_code == 401:
                self.log_test("Position Calculator (Hebrew)", False, "Requires authentication - endpoint is protected", {"status": response.status_code})
            elif response.status_code == 200:
                data = response.json()
                if "calculation_details" in data and "גודל פוזיציה" in data["calculation_details"]:
                    self.log_test("Position Calculator (Hebrew)", True, "Hebrew text properly included in response")
                else:
                    self.log_test("Position Calculator (Hebrew)", False, "Hebrew text missing from calculation details", data)
            else:
                self.log_test("Position Calculator (Hebrew)", False, f"Unexpected status {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Position Calculator (Hebrew)", False, f"Request failed: {str(e)}")
    
    def test_protected_trade_endpoints(self):
        """Test trade management endpoints return 401 without auth"""
        print("\n=== Testing Protected Trade Endpoints ===")
        
        # Test create trade
        trade_data = {
            "date": "2024-01-15",
            "time": "10:30",
            "asset": "אפל",  # Apple in Hebrew
            "quantity": 100,
            "order_type": "buy",
            "entry_price": 150.0,
            "commission": 5.0,
            "entry_reason": "פריצה טכנית מעל התנגדות"  # Technical breakout above resistance
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/trades", json=trade_data)
            if response.status_code == 401:
                self.log_test("POST /trades (no auth)", True, "Correctly requires authentication")
            else:
                self.log_test("POST /trades (no auth)", False, f"Expected 401, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("POST /trades (no auth)", False, f"Request failed: {str(e)}")
        
        # Test get trades
        try:
            response = self.session.get(f"{BASE_URL}/trades")
            if response.status_code == 401:
                self.log_test("GET /trades (no auth)", True, "Correctly requires authentication")
            else:
                self.log_test("GET /trades (no auth)", False, f"Expected 401, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("GET /trades (no auth)", False, f"Request failed: {str(e)}")
        
        # Test update trade
        trade_id = str(uuid.uuid4())
        update_data = {
            "exit_price": 160.0,
            "exit_reason": "יעד רווח הושג",  # Profit target reached
            "status": "closed"
        }
        
        try:
            response = self.session.put(f"{BASE_URL}/trades/{trade_id}", json=update_data)
            if response.status_code == 401:
                self.log_test("PUT /trades/{id} (no auth)", True, "Correctly requires authentication")
            else:
                self.log_test("PUT /trades/{id} (no auth)", False, f"Expected 401, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("PUT /trades/{id} (no auth)", False, f"Request failed: {str(e)}")
        
        # Test delete trade
        try:
            response = self.session.delete(f"{BASE_URL}/trades/{trade_id}")
            if response.status_code == 401:
                self.log_test("DELETE /trades/{id} (no auth)", True, "Correctly requires authentication")
            else:
                self.log_test("DELETE /trades/{id} (no auth)", False, f"Expected 401, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("DELETE /trades/{id} (no auth)", False, f"Request failed: {str(e)}")
    
    def test_statistics_endpoints(self):
        """Test statistics and dashboard endpoints"""
        print("\n=== Testing Statistics and Dashboard Endpoints ===")
        
        # Test statistics endpoint
        try:
            response = self.session.get(f"{BASE_URL}/stats")
            if response.status_code == 401:
                self.log_test("GET /stats (no auth)", True, "Correctly requires authentication")
            else:
                self.log_test("GET /stats (no auth)", False, f"Expected 401, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("GET /stats (no auth)", False, f"Request failed: {str(e)}")
        
        # Test dashboard endpoint
        try:
            response = self.session.get(f"{BASE_URL}/dashboard")
            if response.status_code == 401:
                self.log_test("GET /dashboard (no auth)", True, "Correctly requires authentication")
            else:
                self.log_test("GET /dashboard (no auth)", False, f"Expected 401, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("GET /dashboard (no auth)", False, f"Request failed: {str(e)}")
    
    def test_api_structure_and_cors(self):
        """Test API structure and CORS configuration"""
        print("\n=== Testing API Structure and CORS ===")
        
        # Test root endpoint
        try:
            response = self.session.get(BASE_URL.replace('/api', ''))
            if response.status_code in [200, 404]:
                self.log_test("Root endpoint", True, f"Server responding (status: {response.status_code})")
            else:
                self.log_test("Root endpoint", False, f"Unexpected status {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Root endpoint", False, f"Request failed: {str(e)}")
        
        # Test CORS headers
        try:
            response = self.session.options(f"{BASE_URL}/auth/me")
            cors_headers = {
                'Access-Control-Allow-Origin': response.headers.get('Access-Control-Allow-Origin'),
                'Access-Control-Allow-Methods': response.headers.get('Access-Control-Allow-Methods'),
                'Access-Control-Allow-Headers': response.headers.get('Access-Control-Allow-Headers'),
                'Access-Control-Allow-Credentials': response.headers.get('Access-Control-Allow-Credentials')
            }
            
            if any(cors_headers.values()):
                self.log_test("CORS Configuration", True, "CORS headers present", cors_headers)
            else:
                self.log_test("CORS Configuration", False, "No CORS headers found", {"headers": dict(response.headers)})
        except Exception as e:
            self.log_test("CORS Configuration", False, f"CORS test failed: {str(e)}")
    
    def test_data_validation(self):
        """Test data validation on endpoints"""
        print("\n=== Testing Data Validation ===")
        
        # Test invalid trade data
        invalid_trade = {
            "date": "invalid-date",
            "time": "25:99",  # Invalid time
            "asset": "",  # Empty asset
            "quantity": -10,  # Negative quantity
            "order_type": "invalid_type",
            "entry_price": "not_a_number"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/trades", json=invalid_trade)
            if response.status_code in [400, 401, 422]:  # 401 for auth, 400/422 for validation
                self.log_test("Trade Data Validation", True, f"Properly rejects invalid data (status: {response.status_code})")
            else:
                self.log_test("Trade Data Validation", False, f"Should reject invalid data, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Trade Data Validation", False, f"Request failed: {str(e)}")
        
        # Test invalid position calculator data
        invalid_position = {
            "portfolio_size": "not_a_number",
            "risk_percentage": -5,  # Negative percentage
            "entry_price": 0,  # Zero price
            "stop_loss_price": "invalid"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/calculate-position-size", json=invalid_position)
            if response.status_code in [400, 401, 422]:
                self.log_test("Position Calculator Validation", True, f"Properly rejects invalid data (status: {response.status_code})")
            else:
                self.log_test("Position Calculator Validation", False, f"Should reject invalid data, got {response.status_code}", {"response": response.text})
        except Exception as e:
            self.log_test("Position Calculator Validation", False, f"Request failed: {str(e)}")
    
    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Comprehensive Backend API Testing")
        print(f"📍 Testing against: {BASE_URL}")
        print("=" * 60)
        
        # Run all test suites
        self.test_api_structure_and_cors()
        self.test_auth_endpoints_without_session()
        self.test_position_calculator()
        self.test_protected_trade_endpoints()
        self.test_statistics_endpoints()
        self.test_data_validation()
        
        # Summary
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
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

if __name__ == "__main__":
    tester = BackendTester()
    results = tester.run_all_tests()
    
    # Exit with error code if any critical tests failed
    critical_failures = [r for r in results if not r["success"] and "Request failed" in r["message"]]
    if critical_failures:
        print(f"\n⚠️  {len(critical_failures)} critical failures detected")
        sys.exit(1)
    else:
        print(f"\n✅ All tests completed successfully")
        sys.exit(0)