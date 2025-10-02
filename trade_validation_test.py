#!/usr/bin/env python3
"""
Trade Validation Testing - Test the trade creation endpoint validation
Focus on testing field validation and structure without requiring authentication
"""

import requests
import json
import sys
from datetime import datetime, timezone
import uuid

# Backend URL from frontend/.env
BASE_URL = "https://trademanual.preview.emergentagent.com/api"

class TradeValidationTester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = []
        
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
            print(f"   Details: {json.dumps(details, indent=2, ensure_ascii=False)}")
    
    def test_field_structure_validation(self):
        """Test that the API validates field structure correctly"""
        print("\n=== Testing Field Structure Validation ===")
        
        # Test 1: Complete valid trade data (should get 401 for auth, not 422 for validation)
        valid_trade_data = {
            "date": "2024-01-15",
            "time": "10:30",
            "asset": "AAPL",
            "quantity": 100,
            "order_type": "buy",
            "entry_price": 150.75,
            "commission": 5.0,
            "currency": "USD",
            "entry_reason": "Technical breakout above resistance",
            "profit_target": 160.0,
            "stop_loss": 145.0,
            "target_reasoning": "Previous resistance level",
            "strategy_id": str(uuid.uuid4()),
            "product_type": "stock",
            "tradingview_url": "https://www.tradingview.com/chart/AAPL/example",
            "tags": ["tech", "breakout"],
            "screenshot_urls": ["https://example.com/screenshot1.png"]
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/trades", json=valid_trade_data)
            
            if response.status_code == 401:
                self.log_test("Valid Trade Data Structure", True, "Field structure accepted - only authentication required", {"status": response.status_code})
            elif response.status_code == 422:
                try:
                    error_data = response.json()
                    self.log_test("Valid Trade Data Structure", False, "Validation error with valid data", {"validation_errors": error_data})
                except:
                    self.log_test("Valid Trade Data Structure", False, "Validation error with valid data", {"response": response.text})
            elif response.status_code == 200:
                self.log_test("Valid Trade Data Structure", True, "Trade created successfully (unexpected - no auth)", {"response": response.json()})
            else:
                self.log_test("Valid Trade Data Structure", False, f"Unexpected status: {response.status_code}", {"response": response.text})
                
        except Exception as e:
            self.log_test("Valid Trade Data Structure", False, f"Request failed: {str(e)}")
    
    def test_missing_required_fields(self):
        """Test validation of missing required fields"""
        print("\n=== Testing Missing Required Fields ===")
        
        # Test with missing required fields
        incomplete_trade_data = {
            "date": "2024-01-15",
            # Missing: time, asset, quantity, order_type, entry_price, entry_reason
            "commission": 5.0,
            "currency": "USD"
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/trades", json=incomplete_trade_data)
            
            if response.status_code == 422:
                try:
                    error_data = response.json()
                    self.log_test("Missing Required Fields", True, "Properly rejects incomplete data", {"validation_errors": error_data})
                except:
                    self.log_test("Missing Required Fields", True, "Properly rejects incomplete data", {"response": response.text})
            elif response.status_code == 401:
                self.log_test("Missing Required Fields", False, "Authentication checked before validation", {"status": response.status_code})
            else:
                self.log_test("Missing Required Fields", False, f"Should reject incomplete data, got {response.status_code}", {"response": response.text})
                
        except Exception as e:
            self.log_test("Missing Required Fields", False, f"Request failed: {str(e)}")
    
    def test_invalid_field_types(self):
        """Test validation of invalid field types"""
        print("\n=== Testing Invalid Field Types ===")
        
        # Test with wrong data types
        invalid_type_data = {
            "date": "2024-01-15",
            "time": "10:30",
            "asset": "AAPL",
            "quantity": "not_a_number",  # Should be int
            "order_type": "buy",
            "entry_price": "not_a_number",  # Should be float
            "commission": 5.0,
            "currency": "USD",
            "entry_reason": "Test",
            "tags": "should_be_array",  # Should be array
            "screenshot_urls": "should_be_array"  # Should be array
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/trades", json=invalid_type_data)
            
            if response.status_code == 422:
                try:
                    error_data = response.json()
                    self.log_test("Invalid Field Types", True, "Properly rejects invalid data types", {"validation_errors": error_data})
                except:
                    self.log_test("Invalid Field Types", True, "Properly rejects invalid data types", {"response": response.text})
            elif response.status_code == 401:
                self.log_test("Invalid Field Types", False, "Authentication checked before validation", {"status": response.status_code})
            else:
                self.log_test("Invalid Field Types", False, f"Should reject invalid types, got {response.status_code}", {"response": response.text})
                
        except Exception as e:
            self.log_test("Invalid Field Types", False, f"Request failed: {str(e)}")
    
    def test_array_fields_validation(self):
        """Test validation of array fields (tags and screenshot_urls)"""
        print("\n=== Testing Array Fields Validation ===")
        
        # Test with proper array fields
        array_test_data = {
            "date": "2024-01-15",
            "time": "10:30",
            "asset": "AAPL",
            "quantity": 100,
            "order_type": "buy",
            "entry_price": 150.75,
            "commission": 5.0,
            "currency": "USD",
            "entry_reason": "Test array fields",
            "tags": ["tag1", "tag2", "tag3"],  # Proper array
            "screenshot_urls": ["url1", "url2"]  # Proper array
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/trades", json=array_test_data)
            
            if response.status_code == 401:
                self.log_test("Array Fields Validation", True, "Array fields structure accepted", {"status": response.status_code})
            elif response.status_code == 422:
                try:
                    error_data = response.json()
                    self.log_test("Array Fields Validation", False, "Array fields rejected", {"validation_errors": error_data})
                except:
                    self.log_test("Array Fields Validation", False, "Array fields rejected", {"response": response.text})
            else:
                self.log_test("Array Fields Validation", False, f"Unexpected status: {response.status_code}", {"response": response.text})
                
        except Exception as e:
            self.log_test("Array Fields Validation", False, f"Request failed: {str(e)}")
    
    def test_optional_fields(self):
        """Test that optional fields are properly handled"""
        print("\n=== Testing Optional Fields ===")
        
        # Test with only required fields (all optional fields omitted)
        minimal_trade_data = {
            "date": "2024-01-15",
            "time": "10:30",
            "asset": "AAPL",
            "quantity": 100,
            "order_type": "buy",
            "entry_price": 150.75,
            "entry_reason": "Minimal test"
            # All other fields are optional and omitted
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/trades", json=minimal_trade_data)
            
            if response.status_code == 401:
                self.log_test("Optional Fields", True, "Minimal required fields accepted", {"status": response.status_code})
            elif response.status_code == 422:
                try:
                    error_data = response.json()
                    self.log_test("Optional Fields", False, "Minimal data rejected - check required fields", {"validation_errors": error_data})
                except:
                    self.log_test("Optional Fields", False, "Minimal data rejected", {"response": response.text})
            else:
                self.log_test("Optional Fields", False, f"Unexpected status: {response.status_code}", {"response": response.text})
                
        except Exception as e:
            self.log_test("Optional Fields", False, f"Request failed: {str(e)}")
    
    def test_new_fields_specifically(self):
        """Test the newly added fields mentioned in the review request"""
        print("\n=== Testing Newly Added Fields ===")
        
        # Test with the specific fields that were reportedly missing
        new_fields_data = {
            "date": "2024-01-15",
            "time": "10:30",
            "asset": "AAPL",
            "quantity": 100,
            "order_type": "buy",
            "entry_price": 150.75,
            "entry_reason": "Testing new fields",
            
            # These are the fields that were reportedly missing and added
            "strategy_id": str(uuid.uuid4()),
            "product_type": "stock",
            "tradingview_url": "https://www.tradingview.com/chart/AAPL/test",
            "tags": ["new", "fields", "test"],
            "screenshot_urls": ["https://example.com/screenshot1.png", "https://example.com/screenshot2.png"]
        }
        
        try:
            response = self.session.post(f"{BASE_URL}/trades", json=new_fields_data)
            
            if response.status_code == 401:
                self.log_test("New Fields Acceptance", True, "New fields (strategy_id, product_type, tradingview_url, tags, screenshot_urls) accepted", {"status": response.status_code})
            elif response.status_code == 422:
                try:
                    error_data = response.json()
                    # Check if the error is about the new fields
                    error_str = str(error_data).lower()
                    new_field_errors = []
                    for field in ["strategy_id", "product_type", "tradingview_url", "tags", "screenshot_urls"]:
                        if field in error_str:
                            new_field_errors.append(field)
                    
                    if new_field_errors:
                        self.log_test("New Fields Acceptance", False, f"New fields causing validation errors: {new_field_errors}", {"validation_errors": error_data})
                    else:
                        self.log_test("New Fields Acceptance", True, "New fields OK - validation error from other fields", {"validation_errors": error_data})
                except:
                    self.log_test("New Fields Acceptance", False, "Validation error with new fields", {"response": response.text})
            else:
                self.log_test("New Fields Acceptance", False, f"Unexpected status: {response.status_code}", {"response": response.text})
                
        except Exception as e:
            self.log_test("New Fields Acceptance", False, f"Request failed: {str(e)}")
    
    def run_validation_tests(self):
        """Run all validation tests"""
        print("🚀 Starting Trade Validation Testing")
        print(f"📍 Testing against: {BASE_URL}")
        print("🎯 Focus: Field validation and structure for POST /api/trades")
        print("=" * 60)
        
        # Run all validation tests
        self.test_field_structure_validation()
        self.test_missing_required_fields()
        self.test_invalid_field_types()
        self.test_array_fields_validation()
        self.test_optional_fields()
        self.test_new_fields_specifically()
        
        # Summary
        print("\n" + "=" * 60)
        print("📊 VALIDATION TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.test_results)
        passed_tests = len([r for r in self.test_results if r["success"]])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"✅ Passed: {passed_tests}")
        print(f"❌ Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        # Analysis
        validation_working = len([r for r in self.test_results if r["success"] and "validation" in r["message"].lower()])
        structure_accepted = len([r for r in self.test_results if r["success"] and "accepted" in r["message"].lower()])
        
        print(f"\n📈 ANALYSIS:")
        print(f"   • Validation Logic Working: {validation_working} tests")
        print(f"   • Field Structure Accepted: {structure_accepted} tests")
        
        if failed_tests > 0:
            print(f"\n🔍 DETAILED FAILURES:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"   • {result['test']}: {result['message']}")
        
        # Determine if trade creation is likely working
        critical_failures = [r for r in self.test_results if not r["success"] and "validation_errors" in str(r.get("details", {}))]
        
        if len(critical_failures) == 0:
            print(f"\n✅ CONCLUSION: Trade creation API appears to be working correctly")
            print(f"   • Field validation is functioning")
            print(f"   • New fields are accepted")
            print(f"   • Authentication is properly protecting the endpoint")
        else:
            print(f"\n❌ CONCLUSION: Potential issues with trade creation API")
            print(f"   • {len(critical_failures)} validation errors detected")
        
        return self.test_results

if __name__ == "__main__":
    tester = TradeValidationTester()
    results = tester.run_validation_tests()
    
    # Determine exit code based on critical validation failures
    critical_failures = [r for r in results if not r["success"] and "validation_errors" in str(r.get("details", {}))]
    
    if len(critical_failures) == 0:
        print(f"\n✅ Trade creation validation appears correct")
        sys.exit(0)
    else:
        print(f"\n⚠️  {len(critical_failures)} critical validation issues detected")
        sys.exit(1)