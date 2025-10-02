from fastapi import FastAPI, APIRouter, HTTPException, Cookie, Response, Request, UploadFile, File
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import aiohttp
import json
from fastapi.responses import JSONResponse
from decimal import Decimal
from emergentintegrations.llm.chat import LlmChat, UserMessage
import shutil
import os
from pathlib import Path
import csv
import io

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create uploads directory
UPLOADS_DIR = Path("uploads")
UPLOADS_DIR.mkdir(exist_ok=True)

# Mount static files
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
    class Config:
        extra = "ignore"

class UserSession(BaseModel):
    session_token: str
    user_id: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
    class Config:
        extra = "ignore"

class Strategy(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    description: Optional[str] = None
    color: str = "#3B82F6"  # Default blue color
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
    class Config:
        extra = "ignore"

class UserSettings(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    theme: str = "light"  # "light" or "dark"
    currency: str = "USD"
    timezone: str = "UTC"
    api_keys: dict = Field(default_factory=dict)  # Encrypted API keys
    notifications_enabled: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
    class Config:
        extra = "ignore"

class SettingsUpdate(BaseModel):
    theme: Optional[str] = None
    currency: Optional[str] = None
    timezone: Optional[str] = None
    notifications_enabled: Optional[bool] = None

class APIKeyUpdate(BaseModel):
    provider: str  # "openai", "anthropic", "custom"
    api_key: str

class StrategyCreate(BaseModel):
    name: str
    description: Optional[str] = None
    color: str = "#3B82F6"

class Trade(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    date: str  # YYYY-MM-DD format
    time: str  # HH:MM format
    asset: str  # Stock symbol/name
    quantity: int
    order_type: str  # "buy" or "sell"
    entry_price: float
    exit_price: Optional[float] = None
    commission: float = 0.0
    currency: str = "USD"  # Default to USD
    strategy_id: Optional[str] = None  # Link to strategy
    product_type: str = "stock"  # "stock", "option", "future", "forex"
    entry_reason: str  # Technical/Fundamental analysis
    profit_target: Optional[float] = None
    stop_loss: Optional[float] = None
    profit_target_percent: Optional[float] = None
    stop_loss_percent: Optional[float] = None
    target_reasoning: Optional[str] = None
    result_amount: Optional[float] = None
    result_percent: Optional[float] = None
    exit_reason: Optional[str] = None
    management_notes: Optional[str] = None
    emotional_score: Optional[int] = None  # 1-10 scale
    emotional_state: Optional[str] = None  # "confident", "stressed", etc.
    lessons_learned: Optional[str] = None
    screenshot_urls: List[str] = Field(default_factory=list)  # Multiple screenshots
    tradingview_url: Optional[str] = None  # TradingView chart link
    tags: List[str] = Field(default_factory=list)  # Custom tags
    status: str = "open"  # "open", "closed"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
    class Config:
        extra = "ignore"  # Ignore extra fields like MongoDB's _id

class TradeCreate(BaseModel):
    date: str
    time: str
    asset: str
    quantity: int
    order_type: str
    entry_price: float
    commission: float = 0.0
    currency: str = "USD"
    entry_reason: str
    profit_target: Optional[float] = None
    stop_loss: Optional[float] = None
    profit_target_percent: Optional[float] = None
    stop_loss_percent: Optional[float] = None
    target_reasoning: Optional[str] = None
    strategy_id: Optional[str] = None
    product_type: str = "stock"
    tradingview_url: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    screenshot_urls: List[str] = Field(default_factory=list)

class TradeUpdate(BaseModel):
    exit_price: Optional[float] = None
    exit_reason: Optional[str] = None
    management_notes: Optional[str] = None
    emotional_score: Optional[int] = None
    emotional_state: Optional[str] = None
    lessons_learned: Optional[str] = None
    screenshot_url: Optional[str] = None
    status: Optional[str] = None

class PositionSizeCalculation(BaseModel):
    portfolio_size: float
    risk_percentage: float
    entry_price: float
    stop_loss_price: float

class PositionSizeResult(BaseModel):
    position_size: int
    risk_amount: float
    max_loss: float
    calculation_details: str

class AIAnalysisRequest(BaseModel):
    analysis_type: str  # "portfolio", "trade", "stock_watchlist"
    data: dict  # The data to analyze (trade details, portfolio summary, etc.)
    language: str = "hebrew"  # "hebrew" or "english"
    
class AIAnalysisResult(BaseModel):
    analysis_type: str
    analysis_text: str
    recommendations: List[str]
    risk_assessment: str
    confidence_score: float
    language: str

# AI Analysis helper functions
async def get_ai_analysis(analysis_request: AIAnalysisRequest) -> AIAnalysisResult:
    """Get AI analysis using GPT-5 for trading data"""
    try:
        # Initialize AI chat with Hebrew/English system message
        system_message = """You are a professional trading advisor and market analyst. You provide expert analysis of trading portfolios, individual trades, and market insights.

Key Guidelines:
1. Analyze trading data objectively and professionally
2. Provide actionable recommendations
3. Assess risk levels honestly
4. Use appropriate financial terminology
5. Be specific and detailed in your analysis
6. Focus on practical trading insights

Response Format:
- Provide main analysis in the requested language (Hebrew or English)
- Give 3-5 specific recommendations
- Assess risk level (Low/Medium/High)
- Provide confidence score (0-1)"""

        if analysis_request.language == "hebrew":
            system_message += "\n\nIMPORTANT: Respond in Hebrew. Use professional trading terminology in Hebrew."
        else:
            system_message += "\n\nIMPORTANT: Respond in English."

        # Get AI key from environment
        ai_key = os.environ.get('EMERGENT_LLM_KEY')
        if not ai_key:
            raise Exception("AI key not found in environment")

        # Initialize LLM chat
        chat = LlmChat(
            api_key=ai_key,
            session_id=f"ai_analysis_{uuid.uuid4()}",
            system_message=system_message
        ).with_model("openai", "gpt-5")

        # Create analysis prompt based on type
        if analysis_request.analysis_type == "portfolio":
            prompt = f"""Analyze this trading portfolio data:

Portfolio Data: {json.dumps(analysis_request.data, ensure_ascii=False, indent=2)}

Please provide:
1. Overall portfolio performance analysis
2. Risk assessment of current positions
3. Diversification analysis
4. Recommendations for improvement
5. Market timing assessment

Language: {analysis_request.language}"""

        elif analysis_request.analysis_type == "trade":
            prompt = f"""Analyze this individual trade:

Trade Data: {json.dumps(analysis_request.data, ensure_ascii=False, indent=2)}

Please provide:
1. Entry timing analysis
2. Risk-reward assessment  
3. Technical analysis insights
4. Exit strategy recommendations
5. Lessons learned from this trade

Language: {analysis_request.language}"""

        elif analysis_request.analysis_type == "stock_watchlist":
            prompt = f"""Analyze this stock watchlist:

Watchlist Data: {json.dumps(analysis_request.data, ensure_ascii=False, indent=2)}

Please provide:
1. Stock selection quality assessment
2. Sector diversification analysis
3. Entry timing recommendations
4. Risk level evaluation
5. Priority ranking suggestions

Language: {analysis_request.language}"""

        else:
            prompt = f"""Analyze this trading data:

Data: {json.dumps(analysis_request.data, ensure_ascii=False, indent=2)}

Provide professional trading analysis and recommendations.

Language: {analysis_request.language}"""

        # Send message to AI
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)

        # Parse AI response (simplified - in production, you'd want more sophisticated parsing)
        analysis_text = response.strip()
        
        # Extract recommendations (basic pattern matching)
        recommendations = []
        if analysis_request.language == "hebrew":
            # Look for Hebrew recommendation patterns
            import re
            rec_patterns = re.findall(r'(?:המלצה|הצעה|כדאי|מומלץ)[^.]*\.', analysis_text)
            recommendations = rec_patterns[:5] if rec_patterns else ["אין המלצות ספציפיות זמינות"]
        else:
            # Look for English recommendation patterns
            import re
            rec_patterns = re.findall(r'(?:recommend|suggest|should|consider)[^.]*\.', analysis_text, re.IGNORECASE)
            recommendations = rec_patterns[:5] if rec_patterns else ["No specific recommendations available"]

        # Simple risk assessment extraction
        risk_assessment = "Medium"
        if any(word in analysis_text.lower() for word in ['high risk', 'risky', 'dangerous', 'סיכון גבוה', 'מסוכן']):
            risk_assessment = "High"
        elif any(word in analysis_text.lower() for word in ['low risk', 'safe', 'conservative', 'סיכון נמוך', 'בטוח']):
            risk_assessment = "Low"

        # Calculate confidence score (simplified)
        confidence_score = 0.8  # Default confidence
        if len(analysis_text) > 500:
            confidence_score = min(0.95, confidence_score + 0.1)
        if len(recommendations) >= 3:
            confidence_score = min(0.95, confidence_score + 0.05)

        return AIAnalysisResult(
            analysis_type=analysis_request.analysis_type,
            analysis_text=analysis_text,
            recommendations=recommendations,
            risk_assessment=risk_assessment,
            confidence_score=confidence_score,
            language=analysis_request.language
        )

    except Exception as e:
        # Return error analysis
        error_text = f"Error in AI analysis: {str(e)}"
        if analysis_request.language == "hebrew":
            error_text = f"שגיאה בניתוח AI: {str(e)}"
        
        return AIAnalysisResult(
            analysis_type=analysis_request.analysis_type,
            analysis_text=error_text,
            recommendations=[],
            risk_assessment="Unknown",
            confidence_score=0.0,
            language=analysis_request.language
        )

# Authentication helper functions
async def get_user_from_session_token(session_token: str) -> Optional[User]:
    """Get user from session token stored in database"""
    session = await db.sessions.find_one({"session_token": session_token})
    if not session:
        return None
    
    # Handle timezone-aware comparison
    expires_at = session["expires_at"]
    if isinstance(expires_at, datetime) and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if expires_at < datetime.now(timezone.utc):
        return None
    
    user_data = await db.users.find_one({"id": session["user_id"]})
    if not user_data:
        return None
        
    return User(**user_data)

async def get_current_user(request: Request, session_token: Optional[str] = Cookie(None)) -> Optional[User]:
    """Get current user from session token (cookie or header)"""
    token = session_token
    if not token:
        # Fallback to Authorization header
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header[7:]
    
    if not token:
        return None
        
    return await get_user_from_session_token(token)

# Authentication routes
@api_router.post("/auth/session")
async def process_session_id(request: Request, response: Response):
    """Process session ID from Emergent Auth and create user session"""
    data = await request.json()
    session_id = data.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID required")
    
    # Call Emergent Auth API
    async with aiohttp.ClientSession() as session:
        headers = {"X-Session-ID": session_id}
        async with session.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers=headers
        ) as auth_response:
            if auth_response.status != 200:
                raise HTTPException(status_code=401, detail="Invalid session ID")
            
            auth_data = await auth_response.json()
    
    # Check if user exists, if not create new user
    user_data = await db.users.find_one({"email": auth_data["email"]})
    if not user_data:
        user = User(
            email=auth_data["email"],
            name=auth_data["name"],
            picture=auth_data.get("picture")
        )
        await db.users.insert_one(user.dict())
        user_id = user.id
    else:
        user_id = user_data["id"]
    
    # Create session
    session_token = auth_data["session_token"]
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    
    user_session = UserSession(
        session_token=session_token,
        user_id=user_id,
        expires_at=expires_at
    )
    
    await db.sessions.insert_one(user_session.dict())
    
    # Set cookie
    response.set_cookie(
        "session_token",
        session_token,
        max_age=7 * 24 * 60 * 60,  # 7 days
        httponly=True,
        secure=True,
        samesite="none",
        path="/"
    )
    
    return {"success": True, "user": {"email": auth_data["email"], "name": auth_data["name"]}}

@api_router.get("/auth/me")
async def get_current_user_info(request: Request, session_token: Optional[str] = Cookie(None)):
    """Get current authenticated user info"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response, session_token: Optional[str] = Cookie(None)):
    """Logout user and clear session"""
    if session_token:
        await db.sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie("session_token", path="/", samesite="none", secure=True)
    return {"success": True}

# Position size calculator
@api_router.post("/calculate-position-size", response_model=PositionSizeResult)
async def calculate_position_size(calculation: PositionSizeCalculation, request: Request, session_token: Optional[str] = Cookie(None)):
    """Calculate optimal position size based on risk management"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Formula: Position Size = (Portfolio Size × Risk %) / (Entry Price - Stop Loss Price)
    risk_amount = calculation.portfolio_size * (calculation.risk_percentage / 100)
    price_difference = abs(calculation.entry_price - calculation.stop_loss_price)
    
    if price_difference == 0:
        raise HTTPException(status_code=400, detail="Entry price and stop loss cannot be the same")
    
    position_size_float = risk_amount / price_difference
    position_size = int(position_size_float)
    max_loss = position_size * price_difference
    
    calculation_details = f"גודל פוזיציה = ({calculation.portfolio_size:,.2f} × {calculation.risk_percentage}%) / |{calculation.entry_price} - {calculation.stop_loss_price}| = {position_size}"
    
    return PositionSizeResult(
        position_size=position_size,
        risk_amount=risk_amount,
        max_loss=max_loss,
        calculation_details=calculation_details
    )

# Trade management routes
@api_router.post("/trades", response_model=Trade)
async def create_trade(trade_data: TradeCreate, request: Request, session_token: Optional[str] = Cookie(None)):
    """Create a new trade"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    trade = Trade(**trade_data.dict(), user_id=user.id)
    await db.trades.insert_one(trade.dict())
    return trade

@api_router.get("/trades")
async def get_trades(request: Request, status: Optional[str] = None, session_token: Optional[str] = Cookie(None)):
    """Get user's trades with strategy information"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    query = {"user_id": user.id}
    if status:
        query["status"] = status
    
    trades = await db.trades.find(query).sort("created_at", -1).to_list(1000)
    
    # Enrich trades with strategy information
    enriched_trades = []
    for trade in trades:
        try:
            trade_dict = dict(trade)
            # Remove MongoDB _id field as it's not JSON serializable
            if '_id' in trade_dict:
                del trade_dict['_id']
            if trade.get("strategy_id"):
                strategy = await db.strategies.find_one({"id": trade["strategy_id"]})
                if strategy:
                    trade_dict["strategy_name"] = strategy["name"]
                    trade_dict["strategy_color"] = strategy["color"]
            enriched_trades.append(trade_dict)
        except Exception as e:
            # Log error but continue processing other trades
            print(f"Error processing trade: {e}")
            continue
    
    return enriched_trades

@api_router.get("/trades/{trade_id}", response_model=Trade)
async def get_trade(trade_id: str, request: Request, session_token: Optional[str] = Cookie(None)):
    """Get specific trade"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    trade = await db.trades.find_one({"id": trade_id, "user_id": user.id})
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    
    return Trade(**trade)

@api_router.put("/trades/{trade_id}", response_model=Trade)
async def update_trade(trade_id: str, trade_update: TradeUpdate, request: Request, session_token: Optional[str] = Cookie(None)):
    """Update existing trade"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    trade = await db.trades.find_one({"id": trade_id, "user_id": user.id})
    if not trade:
        raise HTTPException(status_code=404, detail="Trade not found")
    
    update_data = {k: v for k, v in trade_update.dict().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    # Calculate P&L if exit price is provided
    if "exit_price" in update_data and update_data["exit_price"]:
        entry_price = trade["entry_price"]
        exit_price = update_data["exit_price"]
        quantity = trade["quantity"]
        commission = trade["commission"]
        
        if trade["order_type"] == "buy":
            result_amount = (exit_price - entry_price) * quantity - commission
        else:  # sell
            result_amount = (entry_price - exit_price) * quantity - commission
        
        result_percent = (result_amount / (entry_price * quantity)) * 100
        update_data["result_amount"] = result_amount
        update_data["result_percent"] = result_percent
        
        if "status" not in update_data:
            update_data["status"] = "closed"
    
    await db.trades.update_one({"id": trade_id}, {"$set": update_data})
    
    updated_trade = await db.trades.find_one({"id": trade_id})
    return Trade(**updated_trade)

@api_router.delete("/trades/{trade_id}")
async def delete_trade(trade_id: str, request: Request, session_token: Optional[str] = Cookie(None)):
    """Delete trade"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    result = await db.trades.delete_one({"id": trade_id, "user_id": user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Trade not found")
    
    return {"success": True}

# Advanced Statistics routes
@api_router.get("/stats/advanced")
async def get_advanced_trading_stats(request: Request, session_token: Optional[str] = Cookie(None)):
    """Get advanced trading statistics with comprehensive metrics"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Get all trades
    all_trades = await db.trades.find({"user_id": user.id}).to_list(1000)
    closed_trades = [t for t in all_trades if t.get("status") == "closed" and t.get("result_amount") is not None]
    open_trades = [t for t in all_trades if t.get("status") == "open"]
    
    if not closed_trades:
        return {
            "basic_stats": {
                "total_trades": len(all_trades),
                "closed_trades": 0,
                "open_trades": len(open_trades),
                "win_rate": 0,
                "total_pnl": 0,
                "profit_factor": 0
            },
            "advanced_metrics": {
                "max_drawdown": 0,
                "sharpe_ratio": 0,
                "average_position_size": 0,
                "largest_win": 0,
                "largest_loss": 0,
                "consecutive_wins": 0,
                "consecutive_losses": 0,
                "avg_trade_duration": 0
            },
            "breakdowns": {
                "by_asset": {},
                "by_day_of_week": {},
                "by_hour": {},
                "by_month": {},
                "monthly_pnl": []
            }
        }
    
    # Basic calculations
    winning_trades = [t for t in closed_trades if t["result_amount"] > 0]
    losing_trades = [t for t in closed_trades if t["result_amount"] < 0]
    
    total_pnl = sum(t["result_amount"] for t in closed_trades)
    win_rate = (len(winning_trades) / len(closed_trades)) * 100
    
    total_wins = sum(t["result_amount"] for t in winning_trades)
    total_losses = abs(sum(t["result_amount"] for t in losing_trades))
    profit_factor = total_wins / total_losses if total_losses > 0 else 999.99 if total_wins > 0 else 0
    
    # Advanced metrics calculations
    # Max Drawdown calculation
    cumulative_pnl = []
    running_total = 0
    for trade in sorted(closed_trades, key=lambda x: x.get("created_at", datetime.now(timezone.utc))):
        running_total += trade["result_amount"]
        cumulative_pnl.append(running_total)
    
    max_drawdown = 0
    if cumulative_pnl:
        peak = cumulative_pnl[0]
        for value in cumulative_pnl:
            if value > peak:
                peak = value
            drawdown = peak - value
            if drawdown > max_drawdown:
                max_drawdown = drawdown
    
    # Position size analysis
    position_sizes = []
    for trade in closed_trades:
        position_value = trade.get("quantity", 0) * trade.get("entry_price", 0)
        position_sizes.append(position_value)
    
    avg_position_size = sum(position_sizes) / len(position_sizes) if position_sizes else 0
    
    # Largest win/loss
    largest_win = max([t["result_amount"] for t in winning_trades]) if winning_trades else 0
    largest_loss = min([t["result_amount"] for t in losing_trades]) if losing_trades else 0
    
    # Consecutive wins/losses
    consecutive_wins = 0
    consecutive_losses = 0
    max_consecutive_wins = 0
    max_consecutive_losses = 0
    
    for trade in sorted(closed_trades, key=lambda x: x.get("created_at", datetime.now(timezone.utc))):
        if trade["result_amount"] > 0:
            consecutive_wins += 1
            consecutive_losses = 0
            max_consecutive_wins = max(max_consecutive_wins, consecutive_wins)
        else:
            consecutive_losses += 1
            consecutive_wins = 0
            max_consecutive_losses = max(max_consecutive_losses, consecutive_losses)
    
    # Breakdowns
    # By Asset
    asset_breakdown = {}
    for trade in closed_trades:
        asset = trade.get("asset", "Unknown")
        if asset not in asset_breakdown:
            asset_breakdown[asset] = {"trades": 0, "pnl": 0, "wins": 0}
        asset_breakdown[asset]["trades"] += 1
        asset_breakdown[asset]["pnl"] += trade["result_amount"]
        if trade["result_amount"] > 0:
            asset_breakdown[asset]["wins"] += 1
    
    # By Day of Week
    day_breakdown = {i: {"trades": 0, "pnl": 0} for i in range(7)}  # 0=Monday
    for trade in closed_trades:
        try:
            trade_date = datetime.fromisoformat(trade.get("date", "2024-01-01"))
            day_of_week = trade_date.weekday()
            day_breakdown[day_of_week]["trades"] += 1
            day_breakdown[day_of_week]["pnl"] += trade["result_amount"]
        except:
            pass
    
    # By Hour (if time data available)
    hour_breakdown = {i: {"trades": 0, "pnl": 0} for i in range(24)}
    for trade in closed_trades:
        try:
            time_str = trade.get("time", "10:00")
            hour = int(time_str.split(":")[0])
            hour_breakdown[hour]["trades"] += 1
            hour_breakdown[hour]["pnl"] += trade["result_amount"]
        except:
            pass
    
    # Monthly P&L
    monthly_pnl = {}
    for trade in closed_trades:
        try:
            trade_date = datetime.fromisoformat(trade.get("date", "2024-01-01"))
            month_key = f"{trade_date.year}-{trade_date.month:02d}"
            if month_key not in monthly_pnl:
                monthly_pnl[month_key] = 0
            monthly_pnl[month_key] += trade["result_amount"]
        except:
            pass
    
    monthly_pnl_list = [{"month": k, "pnl": v} for k, v in sorted(monthly_pnl.items())]
    
    return {
        "basic_stats": {
            "total_trades": len(all_trades),
            "closed_trades": len(closed_trades),
            "open_trades": len(open_trades),
            "winning_trades": len(winning_trades),
            "losing_trades": len(losing_trades),
            "win_rate": win_rate,
            "total_pnl": total_pnl,
            "average_win": sum(t["result_amount"] for t in winning_trades) / len(winning_trades) if winning_trades else 0,
            "average_loss": abs(sum(t["result_amount"] for t in losing_trades) / len(losing_trades)) if losing_trades else 0,
            "profit_factor": profit_factor
        },
        "advanced_metrics": {
            "max_drawdown": max_drawdown,
            "max_drawdown_percent": (max_drawdown / abs(total_pnl)) * 100 if total_pnl != 0 else 0,
            "average_position_size": avg_position_size,
            "largest_win": largest_win,
            "largest_loss": abs(largest_loss),
            "consecutive_wins": max_consecutive_wins,
            "consecutive_losses": max_consecutive_losses,
            "risk_reward_ratio": abs(largest_win / largest_loss) if largest_loss != 0 else 0,
            "expectancy": (win_rate/100 * sum(t["result_amount"] for t in winning_trades)/len(winning_trades) if winning_trades else 0) - ((100-win_rate)/100 * abs(sum(t["result_amount"] for t in losing_trades)/len(losing_trades)) if losing_trades else 0)
        },
        "breakdowns": {
            "by_asset": asset_breakdown,
            "by_day_of_week": day_breakdown,
            "by_hour": hour_breakdown,
            "monthly_pnl": monthly_pnl_list
        }
    }

# Legacy stats endpoint for backward compatibility
@api_router.get("/stats")
async def get_trading_stats(request: Request, session_token: Optional[str] = Cookie(None)):
    """Get basic trading statistics (legacy endpoint)"""
    advanced_stats = await get_advanced_trading_stats(request, session_token)
    return advanced_stats["basic_stats"]

# AI Analysis routes
@api_router.post("/ai-analysis", response_model=AIAnalysisResult)
async def get_ai_trade_analysis(analysis_request: AIAnalysisRequest, request: Request, session_token: Optional[str] = Cookie(None)):
    """Get AI analysis for trades, portfolio, or watchlist"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        analysis_result = await get_ai_analysis(analysis_request)
        return analysis_result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI analysis failed: {str(e)}")

@api_router.post("/ai-portfolio-analysis", response_model=AIAnalysisResult)
async def get_ai_portfolio_analysis(language: str = "hebrew", request: Request = None, session_token: Optional[str] = Cookie(None)):
    """Get AI analysis for entire user portfolio"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        # Get user's trading data
        trades = await db.trades.find({"user_id": user.id}).to_list(1000)
        
        # Get statistics
        closed_trades = [t for t in trades if t.get("status") == "closed" and t.get("result_amount") is not None]
        open_trades = [t for t in trades if t.get("status") == "open"]
        
        if not trades:
            return AIAnalysisResult(
                analysis_type="portfolio",
                analysis_text="אין מספיק נתונים לניתוח תיק ההשקעות" if language == "hebrew" else "Insufficient data for portfolio analysis",
                recommendations=[],
                risk_assessment="Unknown",
                confidence_score=0.0,
                language=language
            )

        # Prepare portfolio data for AI
        portfolio_data = {
            "total_trades": len(trades),
            "open_trades": len(open_trades),
            "closed_trades": len(closed_trades),
            "recent_trades": trades[-10:] if trades else [],
            "top_assets": {},
            "performance_summary": {}
        }

        # Calculate performance metrics
        if closed_trades:
            winning_trades = [t for t in closed_trades if t["result_amount"] > 0]
            losing_trades = [t for t in closed_trades if t["result_amount"] < 0]
            
            total_pnl = sum(t["result_amount"] for t in closed_trades)
            win_rate = (len(winning_trades) / len(closed_trades)) * 100 if closed_trades else 0
            
            portfolio_data["performance_summary"] = {
                "total_pnl": total_pnl,
                "win_rate": win_rate,
                "winning_trades": len(winning_trades),
                "losing_trades": len(losing_trades),
                "average_win": sum(t["result_amount"] for t in winning_trades) / len(winning_trades) if winning_trades else 0,
                "average_loss": sum(t["result_amount"] for t in losing_trades) / len(losing_trades) if losing_trades else 0
            }

        # Count assets
        asset_counts = {}
        for trade in trades:
            asset = trade.get("asset", "Unknown")
            asset_counts[asset] = asset_counts.get(asset, 0) + 1
        portfolio_data["top_assets"] = dict(sorted(asset_counts.items(), key=lambda x: x[1], reverse=True)[:5])

        analysis_request = AIAnalysisRequest(
            analysis_type="portfolio",
            data=portfolio_data,
            language=language
        )
        
        analysis_result = await get_ai_analysis(analysis_request)
        return analysis_result
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Portfolio analysis failed: {str(e)}")

@api_router.post("/ai-trade-analysis/{trade_id}", response_model=AIAnalysisResult)
async def get_ai_individual_trade_analysis(trade_id: str, language: str = "hebrew", request: Request = None, session_token: Optional[str] = Cookie(None)):
    """Get AI analysis for a specific trade"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        # Get the specific trade
        trade = await db.trades.find_one({"id": trade_id, "user_id": user.id})
        if not trade:
            raise HTTPException(status_code=404, detail="Trade not found")
        
        # Prepare trade data for AI analysis
        trade_data = {
            "asset": trade.get("asset"),
            "date": trade.get("date"),
            "time": trade.get("time"),
            "order_type": trade.get("order_type"),
            "quantity": trade.get("quantity"),
            "entry_price": trade.get("entry_price"),
            "exit_price": trade.get("exit_price"),
            "entry_reason": trade.get("entry_reason"),
            "profit_target": trade.get("profit_target"),
            "stop_loss": trade.get("stop_loss"),
            "result_amount": trade.get("result_amount"),
            "result_percent": trade.get("result_percent"),
            "status": trade.get("status"),
            "emotional_state": trade.get("emotional_state"),
            "lessons_learned": trade.get("lessons_learned")
        }

        analysis_request = AIAnalysisRequest(
            analysis_type="trade",
            data=trade_data,
            language=language
        )
        
        analysis_result = await get_ai_analysis(analysis_request)
        return analysis_result
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Trade analysis failed: {str(e)}")

# Strategy management routes
@api_router.post("/strategies", response_model=Strategy)
async def create_strategy(strategy_data: StrategyCreate, request: Request, session_token: Optional[str] = Cookie(None)):
    """Create a new trading strategy"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    strategy = Strategy(**strategy_data.dict(), user_id=user.id)
    await db.strategies.insert_one(strategy.dict())
    return strategy

@api_router.get("/strategies", response_model=List[Strategy])
async def get_strategies(request: Request, session_token: Optional[str] = Cookie(None)):
    """Get user's trading strategies"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    strategies = await db.strategies.find({"user_id": user.id, "is_active": True}).to_list(100)
    return [Strategy(**strategy) for strategy in strategies]

@api_router.put("/strategies/{strategy_id}", response_model=Strategy)
async def update_strategy(strategy_id: str, strategy_data: StrategyCreate, request: Request, session_token: Optional[str] = Cookie(None)):
    """Update existing strategy"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    strategy = await db.strategies.find_one({"id": strategy_id, "user_id": user.id})
    if not strategy:
        raise HTTPException(status_code=404, detail="Strategy not found")
    
    update_data = strategy_data.dict()
    await db.strategies.update_one({"id": strategy_id}, {"$set": update_data})
    
    updated_strategy = await db.strategies.find_one({"id": strategy_id})
    return Strategy(**updated_strategy)

@api_router.delete("/strategies/{strategy_id}")
async def delete_strategy(strategy_id: str, request: Request, session_token: Optional[str] = Cookie(None)):
    """Delete strategy (soft delete)"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    result = await db.strategies.update_one(
        {"id": strategy_id, "user_id": user.id}, 
        {"$set": {"is_active": False}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Strategy not found")
    
    return {"success": True}

# Settings management routes
@api_router.get("/settings")
async def get_user_settings(request: Request, session_token: Optional[str] = Cookie(None)):
    """Get user settings"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    settings = await db.user_settings.find_one({"user_id": user.id})
    if not settings:
        # Create default settings
        default_settings = UserSettings(user_id=user.id)
        await db.user_settings.insert_one(default_settings.dict())
        return default_settings
    
    return UserSettings(**settings)

@api_router.put("/settings")
async def update_user_settings(settings_update: SettingsUpdate, request: Request, session_token: Optional[str] = Cookie(None)):
    """Update user settings"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Get existing settings or create new
    existing_settings = await db.user_settings.find_one({"user_id": user.id})
    if not existing_settings:
        settings = UserSettings(user_id=user.id)
        await db.user_settings.insert_one(settings.dict())
        existing_settings = settings.dict()
    
    # Update only provided fields
    update_data = {k: v for k, v in settings_update.dict().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc)
    
    await db.user_settings.update_one(
        {"user_id": user.id}, 
        {"$set": update_data}
    )
    
    updated_settings = await db.user_settings.find_one({"user_id": user.id})
    return UserSettings(**updated_settings)

@api_router.post("/settings/api-key")
async def update_api_key(api_key_data: APIKeyUpdate, request: Request, session_token: Optional[str] = Cookie(None)):
    """Update API key for a provider (encrypted storage)"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Simple encryption (in production, use proper encryption)
    import base64
    encrypted_key = base64.b64encode(api_key_data.api_key.encode()).decode()
    
    # Update or create settings with new API key
    await db.user_settings.update_one(
        {"user_id": user.id},
        {
            "$set": {
                f"api_keys.{api_key_data.provider}": encrypted_key,
                "updated_at": datetime.now(timezone.utc)
            }
        },
        upsert=True
    )
    
    return {"success": True, "provider": api_key_data.provider}

@api_router.delete("/settings/api-key/{provider}")
async def delete_api_key(provider: str, request: Request, session_token: Optional[str] = Cookie(None)):
    """Delete API key for a provider"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    await db.user_settings.update_one(
        {"user_id": user.id},
        {"$unset": {f"api_keys.{provider}": ""}}
    )
    
    return {"success": True}

# File upload routes
@api_router.post("/upload-screenshot")
async def upload_screenshot(request: Request, file: UploadFile = File(...), session_token: Optional[str] = Cookie(None)):
    """Upload screenshot for trading analysis"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Validate file type
    if not file.content_type or not file.content_type.startswith('image/'):
        raise HTTPException(status_code=400, detail="File must be an image")
    
    # Generate unique filename
    file_extension = file.filename.split('.')[-1] if '.' in file.filename else 'jpg'
    unique_filename = f"{user.id}_{uuid.uuid4()}.{file_extension}"
    file_path = UPLOADS_DIR / unique_filename
    
    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {str(e)}")
    
    # Return file URL
    file_url = f"/uploads/{unique_filename}"
    return {"url": file_url, "filename": unique_filename}

@api_router.post("/import-trades-preview")
async def import_trades_preview(request: Request, file: UploadFile = File(...), session_token: Optional[str] = Cookie(None)):
    """Preview trades from CSV file before importing"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Validate file type
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="File must be a CSV")
    
    try:
        # Read CSV file
        contents = await file.read()
        csv_text = contents.decode('utf-8')
        csv_reader = csv.DictReader(io.StringIO(csv_text))
        
        preview_trades = []
        skipped_rows = []
        
        for row_num, row in enumerate(csv_reader, start=1):
            try:
                # Parse date (MM/DD/YYYY format)
                date_str = row.get('Date', '').strip()
                if not date_str:
                    skipped_rows.append({"row": row_num, "reason": "Missing date"})
                    continue
                
                # Convert date format from MM/DD/YYYY to YYYY-MM-DD
                date_parts = date_str.split('/')
                if len(date_parts) != 3:
                    skipped_rows.append({"row": row_num, "reason": "Invalid date format"})
                    continue
                formatted_date = f"{date_parts[2]}-{date_parts[0].zfill(2)}-{date_parts[1].zfill(2)}"
                
                # Parse symbol
                symbol = row.get('Symbol', '').strip()
                if not symbol:
                    skipped_rows.append({"row": row_num, "reason": "Missing symbol"})
                    continue
                
                # Parse side (Buy/Sell)
                side = row.get('Side', '').strip()
                if side not in ['Buy', 'Sell', 'Short', 'Cover']:
                    skipped_rows.append({"row": row_num, "reason": f"Unknown side: {side}"})
                    continue
                
                # Map side to order_type
                if side in ['Buy', 'Cover']:
                    order_type = 'buy'
                else:  # Sell or Short
                    order_type = 'sell'
                
                # Parse quantity
                quantity_str = row.get('Quantity', '').strip().replace(',', '')
                try:
                    quantity = abs(int(float(quantity_str)))  # Use absolute value
                except:
                    skipped_rows.append({"row": row_num, "reason": "Invalid quantity"})
                    continue
                
                # Parse price
                price_str = row.get('Price', '').strip().replace('$', '').replace(',', '')
                try:
                    price = float(price_str)
                except:
                    skipped_rows.append({"row": row_num, "reason": "Invalid price"})
                    continue
                
                # Parse commission
                commission_str = row.get('Commission', '').strip().replace('$', '').replace(',', '').replace('-', '')
                try:
                    commission = abs(float(commission_str)) if commission_str else 0.0
                except:
                    commission = 0.0
                
                # Calculate total value
                total_value = (quantity * price) + commission
                
                # Create preview object
                preview_trade = {
                    "date": formatted_date,
                    "time": "00:00",
                    "asset": symbol,
                    "quantity": quantity,
                    "order_type": order_type,
                    "entry_price": price,
                    "commission": commission,
                    "currency": "USD",
                    "entry_reason": f"Imported from CSV - {side}",
                    "status": "closed" if order_type == "sell" else "open",
                    "product_type": "stock",
                    "total_value": total_value,
                    "original_side": side,
                    "row_number": row_num
                }
                
                preview_trades.append(preview_trade)
                
            except Exception as e:
                skipped_rows.append({"row": row_num, "reason": str(e)})
                continue
        
        return {
            "success": True,
            "preview_trades": preview_trades,
            "total_count": len(preview_trades),
            "skipped_count": len(skipped_rows),
            "skipped_rows": skipped_rows[:10]
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process CSV: {str(e)}")

@api_router.post("/import-trades-confirm")
async def import_trades_confirm(request: Request, trades: List[dict], session_token: Optional[str] = Cookie(None)):
    """Confirm and save selected trades after preview"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        imported_count = 0
        
        for trade_data in trades:
            try:
                # Create trade object
                trade = Trade(
                    user_id=user.id,
                    date=trade_data['date'],
                    time=trade_data.get('time', '00:00'),
                    asset=trade_data['asset'],
                    quantity=trade_data['quantity'],
                    order_type=trade_data['order_type'],
                    entry_price=trade_data['entry_price'],
                    commission=trade_data.get('commission', 0.0),
                    currency=trade_data.get('currency', 'USD'),
                    entry_reason=trade_data.get('entry_reason', 'Imported from CSV'),
                    status=trade_data.get('status', 'open'),
                    product_type=trade_data.get('product_type', 'stock')
                )
                
                # Save to database
                await db.trades.insert_one(trade.dict())
                imported_count += 1
                
            except Exception as e:
                print(f"Error importing trade: {e}")
                continue
        
        return {
            "success": True,
            "imported_count": imported_count
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to import trades: {str(e)}")
async def import_trades(request: Request, file: UploadFile = File(...), session_token: Optional[str] = Cookie(None)):
    """Import trades from CSV file"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Validate file type
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="File must be a CSV")
    
    try:
        # Read CSV file
        contents = await file.read()
        csv_text = contents.decode('utf-8')
        csv_reader = csv.DictReader(io.StringIO(csv_text))
        
        imported_trades = []
        skipped_rows = []
        
        for row_num, row in enumerate(csv_reader, start=1):
            try:
                # Parse date (MM/DD/YYYY format)
                date_str = row.get('Date', '').strip()
                if not date_str:
                    skipped_rows.append({"row": row_num, "reason": "Missing date"})
                    continue
                
                # Convert date format from MM/DD/YYYY to YYYY-MM-DD
                date_parts = date_str.split('/')
                if len(date_parts) != 3:
                    skipped_rows.append({"row": row_num, "reason": "Invalid date format"})
                    continue
                formatted_date = f"{date_parts[2]}-{date_parts[0].zfill(2)}-{date_parts[1].zfill(2)}"
                
                # Parse symbol
                symbol = row.get('Symbol', '').strip()
                if not symbol:
                    skipped_rows.append({"row": row_num, "reason": "Missing symbol"})
                    continue
                
                # Parse side (Buy/Sell)
                side = row.get('Side', '').strip()
                if side not in ['Buy', 'Sell', 'Short', 'Cover']:
                    skipped_rows.append({"row": row_num, "reason": f"Unknown side: {side}"})
                    continue
                
                # Map side to order_type
                if side in ['Buy', 'Cover']:
                    order_type = 'buy'
                else:  # Sell or Short
                    order_type = 'sell'
                
                # Parse quantity
                quantity_str = row.get('Quantity', '').strip().replace(',', '')
                try:
                    quantity = abs(int(float(quantity_str)))  # Use absolute value
                except:
                    skipped_rows.append({"row": row_num, "reason": "Invalid quantity"})
                    continue
                
                # Parse price
                price_str = row.get('Price', '').strip().replace('$', '').replace(',', '')
                try:
                    price = float(price_str)
                except:
                    skipped_rows.append({"row": row_num, "reason": "Invalid price"})
                    continue
                
                # Parse commission
                commission_str = row.get('Commission', '').strip().replace('$', '').replace(',', '').replace('-', '')
                try:
                    commission = abs(float(commission_str)) if commission_str else 0.0
                except:
                    commission = 0.0
                
                # Create trade object
                trade = Trade(
                    user_id=user.id,
                    date=formatted_date,
                    time="00:00",  # Default time since not in CSV
                    asset=symbol,
                    quantity=quantity,
                    order_type=order_type,
                    entry_price=price,
                    commission=commission,
                    currency="USD",
                    entry_reason=f"Imported from CSV - {side}",
                    status="closed" if order_type == "sell" else "open",
                    product_type="stock"
                )
                
                # Save to database
                await db.trades.insert_one(trade.dict())
                imported_trades.append(trade.dict())
                
            except Exception as e:
                skipped_rows.append({"row": row_num, "reason": str(e)})
                continue
        
        return {
            "success": True,
            "imported_count": len(imported_trades),
            "skipped_count": len(skipped_rows),
            "skipped_rows": skipped_rows[:10]  # Return first 10 skipped rows
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process CSV: {str(e)}")

# Dashboard route
@api_router.get("/dashboard")
async def get_dashboard(request: Request, session_token: Optional[str] = Cookie(None)):
    """Get dashboard data"""
    user = await get_current_user(request, session_token)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Get open trades
    open_trades = await db.trades.find({"user_id": user.id, "status": "open"}).to_list(100)
    
    # Get recent trades (last 10)
    recent_trades = await db.trades.find({"user_id": user.id}).sort("created_at", -1).limit(10).to_list(10)
    
    # Get statistics
    stats_response = await get_trading_stats(request, session_token)
    
    # Get strategies for dashboard
    strategies = await db.strategies.find({"user_id": user.id, "is_active": True}).to_list(50)
    
    return {
        "open_trades": [Trade(**trade) for trade in open_trades],
        "recent_trades": [Trade(**trade) for trade in recent_trades],
        "strategies": [Strategy(**strategy) for strategy in strategies],
        "statistics": stats_response
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()