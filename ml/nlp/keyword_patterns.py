"""
=============================================================================
EarlyCare - Medical Keyword Patterns and Reference Ranges
=============================================================================
This module contains comprehensive patterns for medical term extraction,
normal/abnormal reference ranges, unit conversions, and validation rules.

These patterns are used by the NLP pipeline for:
- Entity recognition and extraction
- Value validation against medical reference ranges
- Unit conversion and normalization
- Risk level classification

Author: EarlyCare ML Team
Version: 2.0.0
=============================================================================
"""

from typing import Dict, List, Tuple, Optional, Any
from dataclasses import dataclass
from enum import Enum


class RiskLevel(Enum):
    """Risk level classifications for medical parameters."""
    OPTIMAL = "optimal"
    NORMAL = "normal"
    BORDERLINE = "borderline"
    HIGH = "high"
    VERY_HIGH = "very_high"
    LOW = "low"
    VERY_LOW = "very_low"
    CRITICAL = "critical"


@dataclass
class ReferenceRange:
    """
    Medical reference range with risk classifications.
    
    Attributes:
        optimal_min: Minimum value for optimal range
        optimal_max: Maximum value for optimal range
        normal_min: Minimum value for normal range
        normal_max: Maximum value for normal range
        borderline_max: Maximum value before high risk
        high_max: Maximum value before very high risk
        unit: Standard unit for this parameter
        age_specific: Whether range varies by age
        gender_specific: Whether range varies by gender
    """
    optimal_min: float = None
    optimal_max: float = None
    normal_min: float = None
    normal_max: float = None
    borderline_max: float = None
    high_max: float = None
    unit: str = ""
    age_specific: bool = False
    gender_specific: bool = False
    
    def classify_value(self, value: float) -> RiskLevel:
        """
        Classify a value according to reference ranges.
        
        Args:
            value: The value to classify
            
        Returns:
            RiskLevel classification
        """
        # Check for critical low
        if self.normal_min and value < self.normal_min * 0.7:
            return RiskLevel.CRITICAL
        
        # Check for very low
        if self.normal_min and value < self.normal_min:
            return RiskLevel.VERY_LOW
        
        # Check for low
        if self.optimal_min and value < self.optimal_min:
            return RiskLevel.LOW
        
        # Check optimal range
        if self.optimal_min and self.optimal_max:
            if self.optimal_min <= value <= self.optimal_max:
                return RiskLevel.OPTIMAL
        
        # Check normal range
        if self.normal_max and value <= self.normal_max:
            return RiskLevel.NORMAL
        
        # Check borderline
        if self.borderline_max and value <= self.borderline_max:
            return RiskLevel.BORDERLINE
        
        # Check high
        if self.high_max and value <= self.high_max:
            return RiskLevel.HIGH
        
        # Very high or critical
        if self.high_max and value > self.high_max * 1.5:
            return RiskLevel.CRITICAL
        
        return RiskLevel.VERY_HIGH


# =============================================================================
# Medical Test Name Patterns
# Comprehensive regex patterns for identifying medical tests in text
# =============================================================================

GLUCOSE_PATTERNS = [
    r'fasting\s+(?:blood\s+)?(?:sugar|glucose)',
    r'(?:blood\s+)?glucose(?:\s*\([^)]*\))?',
    r'\bfbs\b',
    r'\brbs\b',
    r'random\s+(?:blood\s+)?(?:sugar|glucose)',
    r'\bppbs\b',
    r'post\s*(?:prandial|meal)\s+(?:blood\s+)?(?:sugar|glucose)',
    r'\bogtt\b',
    r'oral\s+glucose\s+tolerance',
    r'glucose\s+(?:fasting|random|level)',
]

FBS_PATTERNS = [
    r'fasting\s+(?:blood\s+)?sugar(?:\s+(?:level|value))?',
    r'\bfbs\b',
    r'\bfbs\s*(?:\(|:)',
    r'fasting\s+blood\s+glucose',
    r'\bfbg\b',
    r'glucose\s*\(\s*fasting\s*\)',
    r'glucose\s*[-:,]\s*fasting',
    r'fasting\s+glucose\s+level',
    r'fasting\s+plasma\s+glucose',
    r'\bfpg\b',
    r'fast(?:ed)?\s+(?:blood\s+)?(?:sugar|glucose)',
    r'after\s+(?:overnight|8\s*(?:hrs?|hours?))\s+fast(?:ing)?',
]

HBA1C_PATTERNS = [
    r'\bhba1c\b',
    r'\bhb\s*a1c\b',
    r'hemoglobin\s+a1c',
    r'glycated\s+hemo?globin',
    r'glycosylated\s+hemo?globin',
    r'\ba1c\b(?!\s+receptor)',
    r'average\s+blood\s+sugar',
]

CHOLESTEROL_PATTERNS = [
    r'total\s+cholesterol',
    r'cholesterol\s+(?:total|level)',
    r'serum\s+cholesterol',
    r'\btc\b(?!\s*(?:scan|scanner))',
    r'(?<!low\s)(?<!high\s)(?<!non-)cholesterol(?!\s+(?:hdl|ldl|ratio))',
]

LDL_PATTERNS = [
    r'\bldl\b(?:\s*[-]?\s*(?:cholesterol|c))?',
    r'low\s+density\s+lipoprotein(?:\s+cholesterol)?',
    r'bad\s+cholesterol',
    r'ldl[-\s]?c\b',
]

HDL_PATTERNS = [
    r'\bhdl\b(?:\s*[-]?\s*(?:cholesterol|c))?',
    r'high\s+density\s+lipoprotein(?:\s+cholesterol)?',
    r'good\s+cholesterol',
    r'hdl[-\s]?c\b',
]

TRIGLYCERIDES_PATTERNS = [
    r'triglycerides?',
    r'\btg\b(?!\s*(?:antibody|ab))',
    r'\btrg\b',
    r'serum\s+triglycerides?',
]

BLOOD_PRESSURE_PATTERNS = [
    r'blood\s+pressure',
    r'\bb\.?p\.?\b',
    r'\bbp\b(?!\s*(?:gas|deep))',
    r'systolic(?:\s+(?:blood\s+)?pressure)?',
    r'diastolic(?:\s+(?:blood\s+)?pressure)?',
    r'arterial\s+pressure',
]

CREATININE_PATTERNS = [
    r'(?:serum\s+)?creatinine',
    r'\bcr\b(?!\s+(?:imaging|scan))',
    r's\.?\s*creatinine',
]

BUN_PATTERNS = [
    r'blood\s+urea\s+nitrogen',
    r'\bbun\b',
    r'urea\s+nitrogen',
    r'serum\s+urea',
]

EGFR_PATTERNS = [
    r'(?:estimated\s+)?glomerular\s+filtration\s+rate',
    r'\begfr\b',
    r'\bgfr\b',
    r'kidney\s+function',
]

HEMOGLOBIN_PATTERNS = [
    r'hemo?globin(?!\s+a1c)',
    r'\bhgb\b',
    r'\bhb\b(?!\s*a1c)',
    r'blood\s+hemo?globin',
]

BMI_PATTERNS = [
    r'body\s+mass\s+index',
    r'\bbmi\b',
]

# Liver Function Tests
AST_PATTERNS = [
    r'aspartate\s+(?:amino)?transferase',
    r'\bast\b(?!\s+(?:node|lymph))',
    r'\bsgot\b',
    r'serum\s+glutamic[\s-]?oxaloacetic\s+transaminase',
]

ALT_PATTERNS = [
    r'alanine\s+(?:amino)?transferase',
    r'\balt\b(?!\s+key)',
    r'\bsgpt\b',
    r'serum\s+glutamic[\s-]?pyruvic\s+transaminase',
]

ALP_PATTERNS = [
    r'alkaline\s+phosphatase',
    r'\balp\b',
    r'\balkp\b',
]

# Thyroid Function Tests
TSH_PATTERNS = [
    r'thyroid\s+stimulating\s+hormone',
    r'\btsh\b',
    r'thyrotropin',
]

T3_PATTERNS = [
    r'\bt3\b(?!\s*(?:vertebra|level))',
    r'triiodothyronine',
    r'free\s+t3',
    r'\bft3\b',
]

T4_PATTERNS = [
    r'\bt4\b(?!\s*(?:vertebra|level))',
    r'thyroxine',
    r'free\s+t4',
    r'\bft4\b',
]

# Complete Blood Count
WBC_PATTERNS = [
    r'white\s+blood\s+cell(?:\s+count)?',
    r'\bwbc\b',
    r'leukocyte(?:\s+count)?',
    r'total\s+wbc',
]

RBC_PATTERNS = [
    r'red\s+blood\s+cell(?:\s+count)?',
    r'\brbc\b',
    r'erythrocyte(?:\s+count)?',
]

PLATELET_PATTERNS = [
    r'platelet(?:\s+count)?',
    r'\bplt\b',
    r'thrombocyte(?:\s+count)?',
]

# Aggregated pattern dictionary for all tests
ALL_TEST_PATTERNS = {
    'glucose': GLUCOSE_PATTERNS,
    'fbs': FBS_PATTERNS,
    'hba1c': HBA1C_PATTERNS,
    'cholesterol': CHOLESTEROL_PATTERNS,
    'ldl': LDL_PATTERNS,
    'hdl': HDL_PATTERNS,
    'triglycerides': TRIGLYCERIDES_PATTERNS,
    'blood_pressure': BLOOD_PRESSURE_PATTERNS,
    'creatinine': CREATININE_PATTERNS,
    'bun': BUN_PATTERNS,
    'egfr': EGFR_PATTERNS,
    'hemoglobin': HEMOGLOBIN_PATTERNS,
    'bmi': BMI_PATTERNS,
    'ast': AST_PATTERNS,
    'alt': ALT_PATTERNS,
    'alp': ALP_PATTERNS,
    'tsh': TSH_PATTERNS,
    't3': T3_PATTERNS,
    't4': T4_PATTERNS,
    'wbc': WBC_PATTERNS,
    'rbc': RBC_PATTERNS,
    'platelet': PLATELET_PATTERNS,
}


# =============================================================================
# Unit Patterns and Conversions
# =============================================================================

COMMON_UNITS = {
    'glucose': ['mg/dL', 'mg/dl', 'mmol/L', 'mmol/l'],
    'hba1c': ['%', 'percent', 'mmol/mol'],
    'cholesterol': ['mg/dL', 'mg/dl', 'mmol/L', 'mmol/l'],
    'ldl': ['mg/dL', 'mg/dl', 'mmol/L', 'mmol/l'],
    'hdl': ['mg/dL', 'mg/dl', 'mmol/L', 'mmol/l'],
    'triglycerides': ['mg/dL', 'mg/dl', 'mmol/L', 'mmol/l'],
    'blood_pressure': ['mmHg', 'mm Hg', 'mm hg'],
    'creatinine': ['mg/dL', 'mg/dl', 'µmol/L', 'umol/L'],
    'bun': ['mg/dL', 'mg/dl', 'mmol/L', 'mmol/l'],
    'egfr': ['mL/min/1.73m²', 'mL/min', 'ml/min'],
    'hemoglobin': ['g/dL', 'g/dl', 'g/L', 'g/l'],
    'bmi': ['kg/m²', 'kg/m2'],
    'ast': ['U/L', 'IU/L', 'u/l'],
    'alt': ['U/L', 'IU/L', 'u/l'],
    'alp': ['U/L', 'IU/L', 'u/l'],
    'tsh': ['mIU/L', 'µIU/mL', 'mU/L'],
    'wbc': ['/µL', '/cumm', '/mm³', 'x10³/µL', 'K/µL'],
    'rbc': ['million/µL', 'x10⁶/µL', 'M/µL'],
    'platelet': ['/µL', 'x10³/µL', 'K/µL'],
}

# Unit conversion factors (to convert TO standard units)
# Standard units: mg/dL for most, mmHg for BP, % for HbA1c
UNIT_CONVERSIONS = {
    'glucose': {
        ('mmol/L', 'mg/dL'): 18.018,
        ('mg/dL', 'mmol/L'): 0.0555,
    },
    'cholesterol': {
        ('mmol/L', 'mg/dL'): 38.67,
        ('mg/dL', 'mmol/L'): 0.0259,
    },
    'ldl': {
        ('mmol/L', 'mg/dL'): 38.67,
        ('mg/dL', 'mmol/L'): 0.0259,
    },
    'hdl': {
        ('mmol/L', 'mg/dL'): 38.67,
        ('mg/dL', 'mmol/L'): 0.0259,
    },
    'triglycerides': {
        ('mmol/L', 'mg/dL'): 88.57,
        ('mg/dL', 'mmol/L'): 0.0113,
    },
    'creatinine': {
        ('µmol/L', 'mg/dL'): 0.0113,
        ('mg/dL', 'µmol/L'): 88.4,
    },
    'hba1c': {
        ('mmol/mol', '%'): lambda x: (x / 10.929) + 2.15,
        ('%', 'mmol/mol'): lambda x: (x - 2.15) * 10.929,
    },
    'hemoglobin': {
        ('g/L', 'g/dL'): 0.1,
        ('g/dL', 'g/L'): 10,
    },
}


# =============================================================================
# Reference Ranges for Medical Parameters
# Based on standard medical guidelines (ADA, ACC/AHA, etc.)
# =============================================================================

NORMAL_RANGES = {
    'glucose': ReferenceRange(
        optimal_min=70, optimal_max=99,
        normal_min=60, normal_max=99,
        borderline_max=125, high_max=200,
        unit='mg/dL'
    ),
    'hba1c': ReferenceRange(
        optimal_min=4.0, optimal_max=5.6,
        normal_min=3.5, normal_max=5.6,
        borderline_max=6.4, high_max=8.0,
        unit='%'
    ),
    'cholesterol': ReferenceRange(
        optimal_min=100, optimal_max=199,
        normal_min=100, normal_max=199,
        borderline_max=239, high_max=300,
        unit='mg/dL'
    ),
    'ldl': ReferenceRange(
        optimal_min=0, optimal_max=99,
        normal_min=0, normal_max=99,
        borderline_max=159, high_max=189,
        unit='mg/dL'
    ),
    'hdl': ReferenceRange(
        optimal_min=60, optimal_max=150,
        normal_min=40, normal_max=150,
        borderline_max=39, high_max=None,  # Low HDL is concerning
        unit='mg/dL'
    ),
    'triglycerides': ReferenceRange(
        optimal_min=0, optimal_max=149,
        normal_min=0, normal_max=149,
        borderline_max=199, high_max=499,
        unit='mg/dL'
    ),
    'systolic_bp': ReferenceRange(
        optimal_min=90, optimal_max=119,
        normal_min=90, normal_max=119,
        borderline_max=139, high_max=179,
        unit='mmHg'
    ),
    'diastolic_bp': ReferenceRange(
        optimal_min=60, optimal_max=79,
        normal_min=60, normal_max=79,
        borderline_max=89, high_max=119,
        unit='mmHg'
    ),
    'creatinine': ReferenceRange(
        optimal_min=0.6, optimal_max=1.2,
        normal_min=0.5, normal_max=1.3,
        borderline_max=1.5, high_max=2.0,
        unit='mg/dL',
        gender_specific=True
    ),
    'bun': ReferenceRange(
        optimal_min=7, optimal_max=20,
        normal_min=6, normal_max=24,
        borderline_max=30, high_max=50,
        unit='mg/dL'
    ),
    'egfr': ReferenceRange(
        optimal_min=90, optimal_max=None,
        normal_min=60, normal_max=None,
        borderline_max=59, high_max=29,  # Lower is worse for eGFR
        unit='mL/min/1.73m²',
        age_specific=True
    ),
    'hemoglobin': ReferenceRange(
        optimal_min=12.0, optimal_max=17.5,
        normal_min=11.0, normal_max=18.0,
        borderline_max=10.9, high_max=None,
        unit='g/dL',
        gender_specific=True
    ),
    'bmi': ReferenceRange(
        optimal_min=18.5, optimal_max=24.9,
        normal_min=18.5, normal_max=24.9,
        borderline_max=29.9, high_max=39.9,
        unit='kg/m²'
    ),
    'ast': ReferenceRange(
        optimal_min=10, optimal_max=40,
        normal_min=5, normal_max=40,
        borderline_max=60, high_max=120,
        unit='U/L'
    ),
    'alt': ReferenceRange(
        optimal_min=7, optimal_max=56,
        normal_min=5, normal_max=56,
        borderline_max=80, high_max=150,
        unit='U/L'
    ),
    'tsh': ReferenceRange(
        optimal_min=0.5, optimal_max=4.0,
        normal_min=0.4, normal_max=4.5,
        borderline_max=6.0, high_max=10.0,
        unit='mIU/L'
    ),
}

# High-risk thresholds for disease prediction
HIGH_RISK_THRESHOLDS = {
    # Diabetes indicators
    'glucose': {'fasting': 126, 'random': 200, 'unit': 'mg/dL'},
    'hba1c': {'diabetes': 6.5, 'prediabetes': 5.7, 'unit': '%'},
    
    # Cardiovascular indicators
    'cholesterol': {'high': 240, 'borderline': 200, 'unit': 'mg/dL'},
    'ldl': {'very_high': 190, 'high': 160, 'borderline': 130, 'unit': 'mg/dL'},
    'hdl': {'low_male': 40, 'low_female': 50, 'unit': 'mg/dL'},  # Low is bad
    'triglycerides': {'very_high': 500, 'high': 200, 'borderline': 150, 'unit': 'mg/dL'},
    
    # Hypertension indicators
    'systolic_bp': {'stage2': 140, 'stage1': 130, 'elevated': 120, 'unit': 'mmHg'},
    'diastolic_bp': {'stage2': 90, 'stage1': 80, 'unit': 'mmHg'},
    
    # Kidney function
    'creatinine': {'high': 1.5, 'unit': 'mg/dL'},
    'egfr': {'ckd_stage3': 60, 'ckd_stage4': 30, 'ckd_stage5': 15, 'unit': 'mL/min'},
    
    # Obesity
    'bmi': {'obese_class3': 40, 'obese_class2': 35, 'obese_class1': 30, 'overweight': 25, 'unit': 'kg/m²'},
}


# =============================================================================
# Validation Functions
# =============================================================================

def validate_medical_value(parameter: str, value: float, unit: str = None) -> Dict[str, Any]:
    """
    Validate a medical value against reference ranges.
    
    Args:
        parameter: Name of the medical parameter
        value: Numeric value to validate
        unit: Unit of measurement (optional, for conversion)
        
    Returns:
        Dictionary with validation results including:
        - is_valid: Whether value is within reasonable range
        - risk_level: Classification of the value
        - message: Human-readable assessment
        - reference_range: The normal range for this parameter
    """
    result = {
        'is_valid': True,
        'risk_level': RiskLevel.NORMAL.value,
        'message': '',
        'reference_range': None,
        'value': value,
        'unit': unit
    }
    
    # Normalize parameter name
    param_lower = parameter.lower().replace(' ', '_')
    
    # Check if we have reference ranges for this parameter
    if param_lower not in NORMAL_RANGES:
        result['message'] = f'No reference range available for {parameter}'
        return result
    
    ref_range = NORMAL_RANGES[param_lower]
    result['reference_range'] = {
        'optimal': (ref_range.optimal_min, ref_range.optimal_max),
        'normal': (ref_range.normal_min, ref_range.normal_max),
        'unit': ref_range.unit
    }
    
    # Classify the value
    risk_level = ref_range.classify_value(value)
    result['risk_level'] = risk_level.value
    
    # Generate appropriate message
    if risk_level == RiskLevel.OPTIMAL:
        result['message'] = f'{parameter} is within optimal range'
    elif risk_level == RiskLevel.NORMAL:
        result['message'] = f'{parameter} is within normal range'
    elif risk_level == RiskLevel.BORDERLINE:
        result['message'] = f'{parameter} is borderline - monitoring recommended'
    elif risk_level == RiskLevel.HIGH:
        result['message'] = f'{parameter} is elevated - medical attention recommended'
    elif risk_level == RiskLevel.VERY_HIGH:
        result['message'] = f'{parameter} is significantly elevated - urgent attention needed'
    elif risk_level == RiskLevel.LOW:
        result['message'] = f'{parameter} is below optimal range'
    elif risk_level == RiskLevel.VERY_LOW:
        result['message'] = f'{parameter} is below normal - medical attention recommended'
    elif risk_level == RiskLevel.CRITICAL:
        result['message'] = f'{parameter} is at critical level - immediate medical attention needed'
        result['is_valid'] = False
    
    return result


def convert_unit(value: float, parameter: str, from_unit: str, to_unit: str) -> float:
    """
    Convert a medical value between units.
    
    Args:
        value: Numeric value to convert
        parameter: Name of the medical parameter
        from_unit: Source unit
        to_unit: Target unit
        
    Returns:
        Converted value (or original if conversion not available)
    """
    param_lower = parameter.lower()
    
    if param_lower not in UNIT_CONVERSIONS:
        return value
    
    # Normalize unit names
    from_unit_lower = from_unit.lower().replace(' ', '')
    to_unit_lower = to_unit.lower().replace(' ', '')
    
    conversions = UNIT_CONVERSIONS[param_lower]
    
    # Find matching conversion
    for (from_u, to_u), factor in conversions.items():
        if from_u.lower().replace(' ', '') == from_unit_lower and \
           to_u.lower().replace(' ', '') == to_unit_lower:
            if callable(factor):
                return factor(value)
            return value * factor
    
    return value


def get_risk_assessment(parameters: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    """
    Generate comprehensive risk assessment from multiple parameters.
    
    Args:
        parameters: Dictionary of extracted medical parameters with values
        
    Returns:
        Dictionary containing risk assessment for different conditions
    """
    assessment = {
        'diabetes_risk': {'score': 0, 'level': 'low', 'factors': []},
        'cardiovascular_risk': {'score': 0, 'level': 'low', 'factors': []},
        'hypertension_risk': {'score': 0, 'level': 'low', 'factors': []},
        'kidney_risk': {'score': 0, 'level': 'low', 'factors': []},
        'overall_health_score': 100,
        'recommendations': []
    }
    
    # Diabetes risk factors
    if 'glucose' in parameters:
        glucose = parameters['glucose'].get('value', 0)
        if glucose >= 126:
            assessment['diabetes_risk']['score'] += 40
            assessment['diabetes_risk']['factors'].append('High fasting glucose')
        elif glucose >= 100:
            assessment['diabetes_risk']['score'] += 20
            assessment['diabetes_risk']['factors'].append('Elevated fasting glucose')
    
    if 'hba1c' in parameters:
        hba1c = parameters['hba1c'].get('value', 0)
        if hba1c >= 6.5:
            assessment['diabetes_risk']['score'] += 40
            assessment['diabetes_risk']['factors'].append('HbA1c in diabetic range')
        elif hba1c >= 5.7:
            assessment['diabetes_risk']['score'] += 20
            assessment['diabetes_risk']['factors'].append('HbA1c in prediabetic range')
    
    # Cardiovascular risk factors
    if 'cholesterol' in parameters:
        chol = parameters['cholesterol'].get('value', 0)
        if chol >= 240:
            assessment['cardiovascular_risk']['score'] += 25
            assessment['cardiovascular_risk']['factors'].append('High total cholesterol')
        elif chol >= 200:
            assessment['cardiovascular_risk']['score'] += 15
            assessment['cardiovascular_risk']['factors'].append('Borderline cholesterol')
    
    if 'ldl' in parameters:
        ldl = parameters['ldl'].get('value', 0)
        if ldl >= 160:
            assessment['cardiovascular_risk']['score'] += 30
            assessment['cardiovascular_risk']['factors'].append('High LDL cholesterol')
        elif ldl >= 130:
            assessment['cardiovascular_risk']['score'] += 15
            assessment['cardiovascular_risk']['factors'].append('Borderline LDL')
    
    if 'hdl' in parameters:
        hdl = parameters['hdl'].get('value', 0)
        if hdl < 40:
            assessment['cardiovascular_risk']['score'] += 25
            assessment['cardiovascular_risk']['factors'].append('Low HDL cholesterol')
    
    # Hypertension risk
    if 'systolic_bp' in parameters or 'blood_pressure_systolic' in parameters:
        key = 'systolic_bp' if 'systolic_bp' in parameters else 'blood_pressure_systolic'
        sbp = parameters[key].get('value', 0)
        if sbp >= 140:
            assessment['hypertension_risk']['score'] += 50
            assessment['hypertension_risk']['factors'].append('Stage 2 hypertension')
        elif sbp >= 130:
            assessment['hypertension_risk']['score'] += 30
            assessment['hypertension_risk']['factors'].append('Stage 1 hypertension')
        elif sbp >= 120:
            assessment['hypertension_risk']['score'] += 15
            assessment['hypertension_risk']['factors'].append('Elevated blood pressure')
    
    # Determine risk levels
    for risk_type in ['diabetes_risk', 'cardiovascular_risk', 'hypertension_risk', 'kidney_risk']:
        score = assessment[risk_type]['score']
        if score >= 60:
            assessment[risk_type]['level'] = 'high'
        elif score >= 30:
            assessment[risk_type]['level'] = 'moderate'
        else:
            assessment[risk_type]['level'] = 'low'
    
    # Calculate overall health score
    total_risk = sum(
        assessment[rt]['score'] 
        for rt in ['diabetes_risk', 'cardiovascular_risk', 'hypertension_risk', 'kidney_risk']
    )
    assessment['overall_health_score'] = max(0, 100 - (total_risk / 4))
    
    # Generate recommendations
    if assessment['diabetes_risk']['level'] in ['moderate', 'high']:
        assessment['recommendations'].append(
            'Consider diabetes screening and lifestyle modifications'
        )
    if assessment['cardiovascular_risk']['level'] in ['moderate', 'high']:
        assessment['recommendations'].append(
            'Cardiovascular assessment recommended - consider diet and exercise changes'
        )
    if assessment['hypertension_risk']['level'] in ['moderate', 'high']:
        assessment['recommendations'].append(
            'Blood pressure monitoring and lifestyle changes recommended'
        )
    
    return assessment

