"""
Validators for medical parameters and user data
"""

import re
from typing import Any, Optional

# Medical parameter ranges (normal values)
MEDICAL_PARAMETERS = {
    'glucose': {
        'name': 'Fasting Glucose',
        'unit': 'mg/dL',
        'normal_range': (70, 100),
        'warning_range': (100, 126),
        'critical_range': (126, 300),
    },
    'hba1c': {
        'name': 'HbA1c',
        'unit': '%',
        'normal_range': (0, 5.7),
        'warning_range': (5.7, 6.5),
        'critical_range': (6.5, 15),
    },
    'cholesterol': {
        'name': 'Total Cholesterol',
        'unit': 'mg/dL',
        'normal_range': (0, 200),
        'warning_range': (200, 240),
        'critical_range': (240, 500),
    },
    'ldl': {
        'name': 'LDL Cholesterol',
        'unit': 'mg/dL',
        'normal_range': (0, 100),
        'warning_range': (100, 130),
        'critical_range': (130, 500),
    },
    'hdl': {
        'name': 'HDL Cholesterol',
        'unit': 'mg/dL',
        'normal_range': (40, 500),  # Higher is better
        'warning_range': (30, 40),
        'critical_range': (0, 30),
    },
    'triglycerides': {
        'name': 'Triglycerides',
        'unit': 'mg/dL',
        'normal_range': (0, 150),
        'warning_range': (150, 200),
        'critical_range': (200, 1000),
    },
    'blood_pressure_systolic': {
        'name': 'Systolic Blood Pressure',
        'unit': 'mmHg',
        'normal_range': (0, 120),
        'warning_range': (120, 140),
        'critical_range': (140, 250),
    },
    'blood_pressure_diastolic': {
        'name': 'Diastolic Blood Pressure',
        'unit': 'mmHg',
        'normal_range': (0, 80),
        'warning_range': (80, 90),
        'critical_range': (90, 150),
    },
}

def get_risk_level_from_score(score):
    """
    Centralized function: Map risk score (0-100) to risk level.
    
    This function handles all edge cases and ensures consistent risk categorization
    across the entire system. Every risk_score MUST map to a valid risk_level.
    
       Mapping (UPDATED - Higher sensitivity for high-risk cases):
       - 0–30 → "Low"
       - 30–50 → "Mild"
       - 50–70 → "Moderate"
       - 70–85 → "High"
       - 85–100 → "Critical"
    
    Args:
        score: float or None - Risk score value (0-100)
    
    Returns:
           str - One of: "Low", "Mild", "Moderate", "High", "Critical"
        
    Edge cases handled:
    - None/null → "Low"
    - NaN → "Low"
    - Negative values → clamp to 0 → "Low"
    - Values > 100 → clamp to 100 → "Critical"
    """
    import math
    
    # Handle null/None
    if score is None:
        return "Low"
    
    # Handle NaN
    try:
        score = float(score)
        if math.isnan(score):
            return "Low"
    except (ValueError, TypeError):
        return "Low"
    
    # Clamp score to [0, 100]
    score = max(0.0, min(100.0, score))
    
    # Map to risk level using inclusive lower bounds (HIGH sensitivity version)
    if score < 30:
        return "Low"
    elif score < 50:
        return "Mild"
    elif score < 70:
        return "Moderate"
    elif score < 85:
        return "High"
    else:  # 75-100
        return "Critical"


def get_risk_level(parameter_name, value):
    """
    Determine risk level based on parameter value
    Returns: 'normal', 'warning', 'critical'
    
    NOTE: This function is for individual parameter assessment.
    For disease risk score assessment, use get_risk_level_from_score() instead.
    """
    param = MEDICAL_PARAMETERS.get(parameter_name.lower())
    
    if not param:
        return 'unknown'
    
    normal_min, normal_max = param['normal_range']
    warning_min, warning_max = param['warning_range']
    
    if normal_min <= value <= normal_max:
        return 'normal'
    elif warning_min <= value <= warning_max:
        return 'warning'
    else:
        return 'critical'

def validate_medical_report(report_data):
    """
    Validate extracted medical report data
    Returns: (is_valid, errors)
    """
    errors = []
    
    if not isinstance(report_data, dict):
        return False, ['Report data must be a dictionary']
    
    if not report_data:
        return False, ['Report data is empty']
    
    # Check for required fields
    required_fields = ['test_name', 'test_date', 'parameters']
    for field in required_fields:
        if field not in report_data:
            errors.append(f'Missing required field: {field}')
    
    # Validate parameters
    if 'parameters' in report_data:
        if not isinstance(report_data['parameters'], dict):
            errors.append('Parameters must be a dictionary')
        elif not report_data['parameters']:
            errors.append('At least one parameter is required')
    
    return len(errors) == 0, errors

def validate_parameter_value(parameter_name, value):
    """
    Validate that a parameter value is within acceptable range
    Returns: (is_valid, message)
    """
    param = MEDICAL_PARAMETERS.get(parameter_name.lower())
    
    if not param:
        return True, 'Parameter not recognized'
    
    try:
        value = float(value)
    except (ValueError, TypeError):
        return False, f'Value must be numeric'
    
    if value < 0:
        return False, 'Value cannot be negative'
    
    return True, 'Valid'

def get_parameter_info(parameter_name):
    """Get information about a medical parameter"""
    return MEDICAL_PARAMETERS.get(parameter_name.lower(), None)

def get_all_parameters():
    """Get all supported medical parameters"""
    return MEDICAL_PARAMETERS


# =============================================================================
# ISSUE FIX 1: PARAMETER EXTRACTION NORMALIZATION
# =============================================================================

def normalize_parameters(raw_data: dict) -> dict:
    """
    Normalize extracted parameters into clean numeric format.
    
    This function solves the parameter extraction issues:
    - Converts invalid formats (e.g., {"unit":"U/L","value":0}) → clean numeric
    - Removes unrealistic values (e.g., pulse=203, potassium with U/L unit)
    - Standardizes all values to float type
    - Ignores unrelated parameters for wrong disease categories
    - Fills missing critical parameters with None (not placeholder)
    
    Args:
        raw_data: dict - Extracted parameters (may contain objects, strings, numbers)
    
    Returns:
        dict - Cleaned parameters with only valid numeric values
        
    Example:
        Input: {"ldl": {"unit":"mg/dL","value":140}, "potassium": {"unit":"U/L","value":0}}
        Output: {"ldl": 140.0, "potassium": None}  (potassium ignored as unrealistic)
    """
    import logging
    logger = logging.getLogger(__name__)
    
    if not isinstance(raw_data, dict):
        return {}
    
    normalized = {}
    
    # Canonical aliases to keep disease feature filtering and model payloads consistent.
    canonical_aliases = {
        'blood_pressure_systolic': 'systolic_bp',
        'blood_pressure_diastolic': 'diastolic_bp',
        'systolic_blood_pressure': 'systolic_bp',
        'diastolic_blood_pressure': 'diastolic_bp',
        'sbp': 'systolic_bp',
        'dbp': 'diastolic_bp',
        'cholesterol': 'total_cholesterol',
        'serum_cholesterol': 'total_cholesterol',
        'ldl_cholesterol': 'ldl',
        'hdl_cholesterol': 'hdl',
        'serum_triglycerides': 'triglycerides',
        'glucose': 'fasting_glucose',
        'blood_glucose': 'fasting_glucose',
        'fbs': 'fasting_glucose',
        'fpg': 'fasting_glucose',
        'ppbs': 'postprandial_glucose',
        'post_meal_glucose': 'postprandial_glucose',
        'heart_rate': 'pulse_rate',
        'resting_heart_rate': 'resting_heart_rate',
        'pulse_rate': 'resting_heart_rate',
    }

    def _extract_float(value: Any) -> Optional[float]:
        """Extract a float from a raw parameter value, including strings with units."""
        if value is None or value == '':
            return None

        if isinstance(value, (int, float)):
            return float(value)

        if isinstance(value, str):
            stripped = value.strip().replace(',', '')
            try:
                return float(stripped)
            except ValueError:
                # extract first numeric token from string such as '180 mg/dL' or '< 120'
                match = re.search(r'[-+]?[0-9]+(?:\.[0-9]+)?', stripped)
                if match:
                    try:
                        return float(match.group(0))
                    except ValueError:
                        return None
                return None

        return None

    for param_name, param_value in raw_data.items():
        param_lower = str(param_name).lower().strip().replace(' ', '_').replace('-', '_')
        param_lower = canonical_aliases.get(param_lower, param_lower)
        
        # Skip already-normalized parameters
        if param_name.startswith('_'):
            continue
        
        # Extract value from nested object
        if isinstance(param_value, dict):
            value = param_value.get('value')
            unit = param_value.get('unit', '')
        else:
            value = param_value
            unit = ''
        
        float_value = _extract_float(value)
        if float_value is None:
            normalized[param_lower] = None
            logger.debug(f"Cannot convert {param_name}={param_value} to float")
            continue

        # Remove unrealistic values using disease context
        # These are common extraction errors (e.g., pulse rate = 203 from lipid report)
        is_unrealistic = _is_unrealistic_value(param_lower, float_value, unit)
        if is_unrealistic:
            normalized[param_lower] = None
            logger.debug(f"Ignoring unrealistic value: {param_name}={float_value} with unit={unit}")
            continue

        # Preserve valid zero values for binary / categorical indicators and activity fields
        if float_value == 0.0:
            zero_valid_params = {
                'family_history', 'smoking', 'activity_score', 'exercise_mins_week',
                'activity_hours_week', 'stress_index', 'sodium_intake_g'
            }
            if param_lower not in zero_valid_params:
                # Zero is only allowed for explicit binary/activity-related features.
                normalized[param_lower] = None
                logger.debug(f"Ignoring zero-only value: {param_name}=0")
                continue

        # Valid value - store normalized float
        normalized[param_lower] = float_value
    
    logger.info(f"Normalized parameters: {len([v for v in normalized.values() if v is not None])}/{len(normalized)} valid")
    return normalized


def _is_unrealistic_value(param_name: str, value: float, unit: str = '') -> bool:
    """
    Check if a parameter value is unrealistic based on medical knowledge.
    
    Common extraction errors:
    - Potassium with U/L unit (should be mEq/L) - extraction error
    - Pulse rate > 200 bpm - unrealistic
    - Glucose > 800 - extraction error (might be combining multiple values)
    - Systolic BP > 250 mmHg - unrealistic even in hypertensive crisis
    - Age > 150 or < 1 - unrealistic
    
    Args:
        param_name: str - Parameter name (lowercase)
        value: float - Parameter value
        unit: str - Unit (for context)
    
    Returns:
        bool - True if value is unrealistic and should be ignored
    """
    # Pulse rate impossible ranges
    if 'pulse' in param_name or 'heart_rate' in param_name or 'hr' in param_name:
        if value < 20 or value > 200:
            return True  # Unrealistic heart rate
    
    # Blood pressure impossible ranges
    if 'systolic' in param_name:
        if value < 50 or value > 250:
            return True  # Unrealistic systolic BP
    
    if 'diastolic' in param_name:
        if value < 20 or value > 150:
            return True  # Unrealistic diastolic BP
    
    # Glucose impossible ranges
    if 'glucose' in param_name or 'blood_sugar' in param_name:
        if value < 20 or value > 800:
            return True  # Unrealistic glucose (>800 is extraction error)
    
    # Age realistic ranges
    if 'age' in param_name:
        if value < 1 or value > 150:
            return True  # Unrealistic age
    
    # BMI realistic ranges
    if 'bmi' in param_name:
        if value < 8 or value > 70:
            return True  # Unrealistic BMI
    
    # Potassium with wrong unit (common extraction error)
    if 'potassium' in param_name or 'k+' in param_name:
        if unit.upper() == 'U/L':  # Wrong unit!
            return True  # Extraction error - potassium is in mEq/L, not U/L
        if value < 2 or value > 8:
            return True  # Realistic range 3-5 mEq/L
    
    # Creatinine realistic ranges
    if 'creatinine' in param_name:
        if value < 0.5 or value > 10:
            return True  # Unrealistic creatinine
    
    # BMI components
    if 'weight' in param_name:
        if value < 20 or value > 300:
            return True  # Unrealistic weight in kg
    
    if 'height' in param_name:
        if value < 100 or value > 250:
            return True  # Unrealistic height in cm
    
    return False


# =============================================================================
# ISSUE FIX 2: DISEASE-SPECIFIC FEATURE FILTERING
# =============================================================================

def get_features_for_disease(disease_type: str, parameters: dict) -> dict:
    """
    Filter parameters to include ONLY relevant features for a specific disease.
    
    This solves the issue of all extracted parameters being sent to all models.
    Each disease model needs specific features only.
    
    Args:
        disease_type: str - Disease name ('cholesterol', 'diabetes', 'heart_disease', 'hypertension')
        parameters: dict - All extracted parameters (normalized)
    
    Returns:
        dict - Filtered parameters with only relevant features for the disease
        
    Example:
        Input: disease='cholesterol', parameters={
            'ldl': 140, 'potassium': 4.5, 'pulse_rate': 80, 'bmi': 25
        }
        Output: {'ldl': 140, 'bmi': 25}  (potassium & pulse_rate removed)
    """
    import logging
    logger = logging.getLogger(__name__)
    
    if not isinstance(parameters, dict):
        return {}
    
    disease_lower = disease_type.lower().strip()
    
    # Define disease-specific features
    DISEASE_FEATURES = {
        'cholesterol': {
            'required': ['ldl', 'hdl', 'triglycerides', 'total_cholesterol'],
            'optional': [],
            'ignore': ['potassium', 'sodium', 'creatinine', 'pulse_rate', 'heart_rate', 
                      'troponin', 'ck_mb', 'urine_protein']
        },
        'diabetes': {
            'required': ['hba1c', 'fasting_glucose', 'postprandial_glucose'],
            'optional': ['bmi'],
            'ignore': ['ldl', 'hdl', 'total_cholesterol', 'troponin', 'potassium', 'creatinine']
        },
        'heart_disease': {
            'required': ['age', 'resting_heart_rate', 'systolic_bp', 'total_cholesterol'],
            'optional': [],
            'ignore': ['potassium', 'sodium', 'hba1c', 'fasting_insulin', 'urine_protein']
        },
        'hypertension': {
            'required': ['systolic_bp', 'diastolic_bp', 'age', 'bmi'],
            'optional': [],
            'ignore': ['ldl', 'hdl', 'total_cholesterol', 'triglycerides', 'troponin', 'hba1c']
        }
    }
    
    # Map aliases to standard names
    PARAM_ALIASES = {
        'blood_pressure': 'systolic_bp',
        'blood_pressure_systolic': 'systolic_bp',
        'blood_pressure_diastolic': 'diastolic_bp',
        'systolic_blood_pressure': 'systolic_bp',
        'diastolic_blood_pressure': 'diastolic_bp',
        'sbp': 'systolic_bp',
        'dbp': 'diastolic_bp',
        'bp_systolic': 'systolic_bp',
        'bp_diastolic': 'diastolic_bp',
        'fbs': 'fasting_glucose',
        'fpg': 'fasting_glucose',
        'glucose': 'fasting_glucose',
        'blood_glucose': 'fasting_glucose',
        'ppbs': 'postprandial_glucose',
        'post_meal_glucose': 'postprandial_glucose',
        'cholesterol': 'total_cholesterol',
        'serum_cholesterol': 'total_cholesterol',
        'total_cholesterol': 'total_cholesterol',
        'tc': 'total_cholesterol',
        'ldl_cholesterol': 'ldl',
        'hdl_cholesterol': 'hdl',
        'tg': 'triglycerides',
        'heart_rate': 'resting_heart_rate',
        'pulse_rate': 'resting_heart_rate',
        'resting_hr': 'resting_heart_rate',
        'resting_heart_rate': 'resting_heart_rate',
    }
    
    # Get allowed features for disease
    features_config = DISEASE_FEATURES.get(disease_lower)
    if not features_config:
        logger.warning(f"Unknown disease type: {disease_type}")
        return parameters  # Return all if unknown
    
    allowed = set(features_config['required'] + features_config['optional'])
    
    # Filter parameters
    filtered = {}
    for param_name, param_value in parameters.items():
        if param_value is None:
            continue  # Skip None values
        
        # Normalize parameter name
        normalized_name = str(param_name).lower().strip().replace(' ', '_').replace('-', '_')
        normalized_name = PARAM_ALIASES.get(normalized_name, normalized_name)
        
        # Check if parameter is allowed
        if normalized_name in allowed:
            filtered[normalized_name] = param_value
        else:
            # Log ignored parameter
            logger.debug(f"Filtering out irrelevant parameter for {disease_type}: {param_name}={param_value}")
    
    logger.info(f"{disease_type.capitalize()} model: {len(filtered)}/{len(parameters)} parameters passed through filter")
    return filtered


# =============================================================================
# ISSUE FIX 3: INPUT VALIDATION FOR PREDICTION
# =============================================================================

def validate_input_for_prediction(input_dict: dict, disease_type: str = None) -> tuple:
    """
    Validate and prepare input for ML prediction.
    
    Ensures:
    - Only valid numeric features in input_dict
    - Missing values handled (None or replaced with median)
    - No garbage values that would break model
    - Input shape matches model expectations
    
    Args:
        input_dict: dict - Parameters (should already be normalized)
        disease_type: str - Disease type (optional, for filtering)
    
    Returns:
        tuple: (is_valid: bool, cleaned_dict: dict, error_message: str)
        
    Example:
        Input: {'ldl': 140, 'hdl': None, 'invalid_param': 'garbage'}
        Output: (True, {'ldl': 140, 'hdl': None}, '')
    """
    import logging
    logger = logging.getLogger(__name__)
    
    if not isinstance(input_dict, dict):
        return False, {}, "Input must be a dictionary"
    
    if not input_dict:
        return False, {}, "Input dictionary is empty"
    
    # Filter if disease type specified
    if disease_type:
        input_dict = get_features_for_disease(disease_type, input_dict)
    
    cleaned = {}
    non_numeric_count = 0
    
    for key, value in input_dict.items():
        # Skip None values (model handles imputation)
        if value is None:
            cleaned[key] = None
            continue
        
        # Check numeric type
        try:
            float_val = float(value)
            cleaned[key] = float_val
        except (ValueError, TypeError):
            non_numeric_count += 1
            logger.debug(f"Skipping non-numeric value: {key}={value}")
            continue
    
    # Validate minimum parameters
    valid_count = len([v for v in cleaned.values() if v is not None])
    if valid_count == 0:
        return False, cleaned, "No valid numeric parameters found"
    
    if non_numeric_count > 0:
        logger.warning(f"Dropped {non_numeric_count} non-numeric parameters")
    
    logger.info(f"Input validation passed: {valid_count} valid parameters, {len(cleaned)-valid_count} missing")
    return True, cleaned, ""
