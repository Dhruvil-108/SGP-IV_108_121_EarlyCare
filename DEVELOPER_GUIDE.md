# EarlyCare Risk Level Mapping - Developer Guide

## Quick Reference

### Centralized Risk Mapping Function

**Location:** `backend/utils/validators.py`

**Function Signature:**
```python
def get_risk_level_from_score(score):
    """
    Map risk score (0-100) to risk level.
    Returns: "Low", "Moderate", "High", or "Critical"
    """
```

### Risk Level Mapping Table

| Score Range | Risk Level | Use Case |
|-------------|-----------|----------|
| 0–25       | Low       | Healthy, no immediate concern |
| 25–50      | Moderate  | Early warning signs, monitor closely |
| 50–75      | High      | Significant risk, intervention needed |
| 75–100     | Critical  | Immediate intervention required |

---

## Usage Examples

### Basic Usage
```python
from utils.validators import get_risk_level_from_score

# Score 50 → High risk
risk_level = get_risk_level_from_score(50)
print(risk_level)  # Output: "High"

# Score 20 → Low risk
risk_level = get_risk_level_from_score(20)
print(risk_level)  # Output: "Low"
```

### With Edge Cases
```python
# Null value → defaults to Low
risk_level = get_risk_level_from_score(None)  # "Low"

# NaN value → defaults to Low
risk_level = get_risk_level_from_score(float('nan'))  # "Low"

# Negative → clamped to 0 → Low
risk_level = get_risk_level_from_score(-10)  # "Low"

# Over 100 → clamped to 100 → Critical
risk_level = get_risk_level_from_score(150)  # "Critical"

# String number → converted
risk_level = get_risk_level_from_score("75")  # "Critical"
```

### In Disease Models
```python
class CholesterolRiskModel:
    def _risk_level(self, score: float) -> str:
        """Calculate risk level from score."""
        return get_risk_level_from_score(score)

# Usage in prediction
def predict_risk(self, input_dict):
    score = self._predict_score(input_dict)
    return {
        "risk_score": score,
        "risk_level": self._risk_level(score),  # Uses centralized function
        "confidence": self._confidence(input_dict),
        "contributing_factors": self._contributing_factors(input_dict, score)
    }
```

### In Analytics Routes
```python
from utils.validators import get_risk_level_from_score

# Normalize missing risk_level
prediction = {"risk_score": 50}
risk_level = prediction.get('risk_level')
if not risk_level or risk_level == 'Unknown':
    risk_level = get_risk_level_from_score(prediction.get('risk_score', 0))

# Build distribution
distribution = {'Low': 0, 'Moderate': 0, 'High': 0, 'Critical': 0}
for disease, prediction in predictions.items():
    level = get_risk_level_from_score(prediction.get('risk_score', 0))
    distribution[level] += 1
```

### In Normalization Functions
```python
def _normalize_risk_predictions(predictions: dict) -> dict:
    """Normalize prediction payload to shared schema."""
    normalized = {}
    for disease, data in predictions.items():
        score = data.get('risk_score', 0)
        level = data.get('risk_level')
        
        # Ensure level is valid
        if not level or level == 'Unknown':
            level = get_risk_level_from_score(score)
        
        normalized[disease] = {
            'risk_score': score,
            'risk_level': level,
            'confidence': data.get('confidence', 0.5),
            'contributing_factors': data.get('contributing_factors', [])
        }
    return normalized
```

---

## Frontend Usage

### JavaScript/React
```javascript
// Determine risk badge color/styling
const getRiskBadge = (riskLevel) => {
  const badgeMap = {
    'Low': { color: 'green', icon: '✓' },
    'Moderate': { color: 'yellow', icon: '⚠' },
    'High': { color: 'orange', icon: '⚠' },
    'Critical': { color: 'red', icon: '✗' }
  };
  return badgeMap[riskLevel] || badgeMap['Low'];
};

// Render risk level
const renderRisk = (riskScore) => {
  const riskLevel = getRiskLevelFromScore(riskScore); // From API or calculation
  const badge = getRiskBadge(riskLevel);
  return `<span style="color: ${badge.color}">${badge.icon} ${riskLevel}</span>`;
};
```

---

## Important Notes

### ✅ DO
- Use `get_risk_level_from_score()` for ALL risk mapping
- Store both `risk_score` and `risk_level` in responses
- Handle null/missing gracefully with fallback to score
- Test with boundary values (24.99, 25, 49.99, 50, etc.)
- Document risk levels in API specs

### ❌ DON'T
- Hardcode risk level strings anywhere else
- Use different mapping logic in different places
- Return "Unknown" as risk_level
- Skip the centralized function for performance reasons
- Store only risk_level without risk_score

---

## Testing Your Implementation

```python
import unittest
from utils.validators import get_risk_level_from_score

class TestMyRiskMapping(unittest.TestCase):
    def test_basic_mapping(self):
        # Test range boundaries
        self.assertEqual(get_risk_level_from_score(0), "Low")
        self.assertEqual(get_risk_level_from_score(25), "Moderate")
        self.assertEqual(get_risk_level_from_score(50), "High")
        self.assertEqual(get_risk_level_from_score(75), "Critical")
    
    def test_edge_cases(self):
        # Test null/NaN/invalid
        self.assertEqual(get_risk_level_from_score(None), "Low")
        self.assertEqual(get_risk_level_from_score(float('nan')), "Low")
        self.assertEqual(get_risk_level_from_score("invalid"), "Low")
    
    def test_clamping(self):
        # Test value clamping
        self.assertEqual(get_risk_level_from_score(-100), "Low")
        self.assertEqual(get_risk_level_from_score(150), "Critical")
```

---

## Common Patterns

### Pattern 1: API Response Standardization
```python
@app.route('/api/risk/predict', methods=['POST'])
def predict_risk():
    score = calculate_risk_score(input_data)
    return {
        "risk_score": round(score, 2),
        "risk_level": get_risk_level_from_score(score),  # Always use this
        "confidence": calculate_confidence(),
        "contributing_factors": identify_factors()
    }
```

### Pattern 2: Analytics Aggregation
```python
def get_risk_distribution():
    distribution = {'Low': 0, 'Moderate': 0, 'High': 0, 'Critical': 0}
    for report in reports:
        for disease, pred in report['risk_predictions'].items():
            level = get_risk_level_from_score(pred.get('risk_score', 0))
            distribution[level] += 1
    return distribution
```

### Pattern 3: Frontend Risk Display
```javascript
// Always use consistent level names from backend
const getRiskColor = (riskLevel) => {
  switch(riskLevel) {
    case 'Low': return 'green';
    case 'Moderate': return 'yellow';
    case 'High': return 'orange';
    case 'Critical': return 'red';
    default: return 'gray';
  }
};
```

---

## Troubleshooting

### Issue: Getting "Unknown Risk"
**Solution:** Use `get_risk_level_from_score()` with fallback
```python
risk_level = prediction.get('risk_level')
if not risk_level or risk_level == 'Unknown':
    risk_level = get_risk_level_from_score(prediction.get('risk_score', 0))
```

### Issue: Inconsistent Risk Levels
**Solution:** Verify both backend and frontend use same function/mapping
```python
# Backend should return
{'risk_level': 'High'}  # Not 'high' or 'HIGH'

// Frontend should handle
if (riskLevel === 'High') { ... }  // Exact string match
```

### Issue: Missing Risk Level in Response
**Solution:** Always calculate from score
```python
for disease, pred in predictions.items():
    if 'risk_level' not in pred:
        pred['risk_level'] = get_risk_level_from_score(pred.get('risk_score', 0))
```

---

## Migration Guide

If you have code using old `_risk_level()` methods:

### Old Code
```python
class MyModel:
    def _risk_level(self, score):
        if score < 25:
            return "Low"
        # ... rest of mapping
```

### New Code
```python
from utils.validators import get_risk_level_from_score

class MyModel:
    def _risk_level(self, score):
        return get_risk_level_from_score(score)
```

---

## Reference Implementation

**File:** `backend/utils/validators.py`

```python
def get_risk_level_from_score(score):
    """
    Centralized function: Map risk score (0-100) to risk level.
    
    Mapping logic:
    - 0–25 → "Low"
    - 25–50 → "Moderate"
    - 50–75 → "High"
    - 75–100 → "Critical"
    
    Handles edge cases:
    - None/null → "Low"
    - NaN → "Low"
    - Negative → clamp to 0 → "Low"
    - >100 → clamp to 100 → "Critical"
    """
    import math
    
    if score is None:
        return "Low"
    
    try:
        score = float(score)
        if math.isnan(score):
            return "Low"
    except (ValueError, TypeError):
        return "Low"
    
    score = max(0.0, min(100.0, score))
    
    if score < 25:
        return "Low"
    elif score < 50:
        return "Moderate"
    elif score < 75:
        return "High"
    else:
        return "Critical"
```

---

## Support

For questions or issues:
1. Check this guide first
2. Review test cases in `backend/tests/test_risk_level_mapping.py`
3. Consult `RISK_MAPPING_FIX_SUMMARY.md` for full implementation details
4. Review actual usage in disease models or analytics routes
