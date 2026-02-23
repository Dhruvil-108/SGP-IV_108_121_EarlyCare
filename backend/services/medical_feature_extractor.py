"""
=============================================================================
EarlyCare - Multi-Disease Medical Feature Extractor
=============================================================================
Production-grade PDF extraction module for extracting multiple clinically
relevant parameters organized by disease categories.

Features:
- Multi-disease feature extraction (Diabetes, Heart Disease, Hypertension, Cholesterol)
- Robust regex + keyword mapping for label variations
- OCR + text extraction support
- Unit normalization and conversion
- Confidence scoring for extracted values
- Structured JSON output for ML model input
- Backward compatible with single-parameter extraction

Author: EarlyCare ML Team
Version: 2.0.0
=============================================================================
"""

import re
import logging
from typing import Dict, Any, List, Tuple, Optional, Union
from dataclasses import dataclass, field
from enum import Enum
from abc import ABC, abstractmethod

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# =============================================================================
# Enums and Data Classes
# =============================================================================

class ExtractionConfidence(Enum):
    """Confidence levels for extracted values."""
    HIGH = "high"          # Exact match with clear value
    MEDIUM = "medium"      # Partial match or ambiguous context
    LOW = "low"            # Inferred or uncertain match
    MISSING = "missing"    # Value not found


@dataclass
class ExtractedValue:
    """
    Represents a single extracted medical value with metadata.
    
    Attributes:
        value: The numeric value (None if not found)
        raw_text: Original text that was matched
        unit: Detected unit (normalized)
        confidence: Extraction confidence level
        source: Where the value was extracted from ('text' or 'table')
        original_unit: Unit as it appeared in source
        conversion_applied: Whether unit conversion was applied
    """
    value: Optional[float] = None
    raw_text: str = ""
    unit: str = ""
    confidence: ExtractionConfidence = ExtractionConfidence.MISSING
    source: str = "text"
    original_unit: str = ""
    conversion_applied: bool = False
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization."""
        return {
            'value': self.value,
            'raw_text': self.raw_text,
            'unit': self.unit,
            'confidence': self.confidence.value,
            'source': self.source,
            'original_unit': self.original_unit,
            'conversion_applied': self.conversion_applied
        }
    
    def is_valid(self) -> bool:
        """Check if extraction has a valid value."""
        return self.value is not None and self.confidence != ExtractionConfidence.MISSING


@dataclass
class DiseaseFeatureSet:
    """
    Container for all features of a specific disease.
    
    Attributes:
        disease_name: Name of the disease category
        features: Dictionary of feature names to extracted values
        extraction_summary: Summary statistics for the extraction
    """
    disease_name: str
    features: Dict[str, ExtractedValue] = field(default_factory=dict)
    extraction_summary: Dict[str, Any] = field(default_factory=dict)
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization."""
        result = {}
        for feature_name, extracted in self.features.items():
            result[feature_name] = extracted.to_dict()
        
        # Add summary
        result['_extraction_summary'] = {
            'total_features': len(self.features),
            'extracted_count': sum(1 for v in self.features.values() if v.is_valid()),
            'missing_count': sum(1 for v in self.features.values() if not v.is_valid()),
            'high_confidence_count': sum(
                1 for v in self.features.values() 
                if v.confidence == ExtractionConfidence.HIGH
            )
        }
        return result
    
    def get_ml_features(self) -> Dict[str, Optional[float]]:
        """Get features formatted for ML model input (values only)."""
        return {
            name: extracted.value 
            for name, extracted in self.features.items()
        }


# =============================================================================
# Feature Configuration
# =============================================================================

class FeatureConfig:
    """
    Configuration for medical feature patterns and units.
    
    This class defines all the patterns, aliases, and unit configurations
    for each medical feature that can be extracted.
    """
    
    # =========================================================================
    # DIABETES FEATURES
    # =========================================================================
    DIABETES_FEATURES = {
        'fasting_glucose': {
            'patterns': [
                # "Fasting Glucose" or "Fasting Blood Sugar" patterns
                r'(?:fasting|fbs|fpg)\s*(?:blood\s+)?(?:sugar|glucose|plasma\s+glucose)',
                r'fasting\s+plasma\s+glucose',
                r'\bfbs\b',
                r'\bfpg\b',
                # "Glucose (Fasting)" or "Glucose, Fasting" patterns - common in lab reports
                r'glucose\s*[\(\[,\-:]\s*fasting',
                r'glucose\s+fasting',
                r'blood\s+sugar\s*[\(\[]\s*fasting\s*[\)\]]',
                r'glucose\s*-\s*fasting',
                r'sugar\s*[\(\[,\-:]\s*fasting',
                # Generic glucose without qualifier - lower priority, handle elsewhere
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (20, 600),
            'aliases': ['fbs', 'fpg', 'fasting blood sugar', 'fasting plasma glucose', 'fasting blood glucose'],
        },
        'random_glucose': {
            'patterns': [
                r'(?:random|rbs)\s*(?:blood\s+)?(?:sugar|glucose)',
                r'\brbs\b',
                r'glucose\s*[\(\[,\-:]\s*random',
                r'glucose\s+random',
                r'blood\s+sugar\s*[\(\[]\s*random\s*[\)\]]',
                r'glucose\s*-\s*random',
                r'casual\s+(?:blood\s+)?glucose',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (20, 800),
            'aliases': ['rbs', 'random blood sugar', 'random blood glucose'],
        },
        'postprandial_glucose': {
            'patterns': [
                r'(?:post\s*(?:prandial|meal)?|pp|ppbs|pp2bs)\s*(?:blood\s+)?(?:sugar|glucose)',
                r'\bppbs\b',
                r'\bpp2bs\b',
                r'(?:2\s*(?:hr?|hour)?\s*)?post\s*(?:prandial|meal)',
                r'glucose\s*[\(\[,\-:]\s*(?:pp|post)',
                r'blood\s+sugar\s*[\(\[]\s*pp\s*[\)\]]',
                r'after\s+meal\s+(?:blood\s+)?(?:sugar|glucose)',
                r'pp\s*(?:blood\s+)?(?:sugar|glucose)',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (40, 600),
            'aliases': ['ppbs', 'pp2bs', 'post prandial blood sugar', '2hr pp', 'post meal glucose'],
        },
        'hba1c': {
            'patterns': [
                r'\bhba1c\b',
                r'\bhb\s*a1c\b',
                r'glyc(?:os)?ylated\s+h(?:a)?emoglobin',
                r'glyco\s*hb',
                r'hemoglobin\s*a1c',
                r'haemoglobin\s*a1c',
                r'\ba1c\b(?!\s+receptor)',
                r'average\s+blood\s+sugar',
                r'glycated\s+h(?:a)?emoglobin',
            ],
            'standard_unit': '%',
            'valid_range': (3.0, 18.0),
            'aliases': ['hba1c', 'glycosylated hemoglobin', 'glyco hb', 'a1c'],
        },
        'urine_glucose': {
            'patterns': [
                r'urine\s+(?:sugar|glucose)',
                r'glycosuria',
                r'urinary\s+glucose',
                r'glucose[\s,]+urine',
                r'sugar[\s,]+urine',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (0, 1000),
            'aliases': ['urine sugar', 'glycosuria'],
            'is_qualitative': True,  # Can be "Nil", "Trace", "+", "++", etc.
        },
        'fasting_insulin': {
            'patterns': [
                r'(?:fasting\s+)?(?:serum\s+)?insulin',
                r'insulin[\s,]+fasting',
                r'fasting\s+insulin\s+level',
                r'serum\s+insulin',
            ],
            'standard_unit': 'µIU/mL',
            'valid_range': (1, 300),
            'aliases': ['serum insulin', 'fasting insulin'],
        },
    }
    
    # =========================================================================
    # HEART DISEASE FEATURES
    # =========================================================================
    HEART_DISEASE_FEATURES = {
        'total_cholesterol': {
            'patterns': [
                r'total\s+cholesterol',
                r'cholesterol[\s,]+total',
                r'serum\s+cholesterol',
                r'\btc\b(?!\s*(?:scan|scanner))',
                r't\.?\s*cholesterol',
                r'(?<!ldl[\s-])(?<!hdl[\s-])(?<!non[\s-])cholesterol(?!\s+(?:hdl|ldl|ratio))',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (50, 500),
            'aliases': ['total cholesterol', 'tc', 'serum cholesterol'],
        },
        'ldl_cholesterol': {
            'patterns': [
                r'\bldl\b(?:\s*[-]?\s*(?:cholesterol|c(?:hol)?))?',
                r'low\s+density\s+lipoprotein(?:\s+cholesterol)?',
                r'ldl[-\s]?c\b',
                r'bad\s+cholesterol',
                r'ldl[\s-]?cholesterol',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (20, 400),
            'aliases': ['ldl', 'ldl cholesterol', 'bad cholesterol', 'ldl-c'],
        },
        'hdl_cholesterol': {
            'patterns': [
                r'\bhdl\b(?:\s*[-]?\s*(?:cholesterol|c(?:hol)?))?',
                r'high\s+density\s+lipoprotein(?:\s+cholesterol)?',
                r'hdl[-\s]?c\b',
                r'good\s+cholesterol',
                r'hdl[\s-]?cholesterol',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (10, 150),
            'aliases': ['hdl', 'hdl cholesterol', 'good cholesterol', 'hdl-c'],
        },
        'triglycerides': {
            'patterns': [
                r'triglycerides?',
                r'\btg\b(?!\s*(?:antibody|ab))',
                r'\btrg\b',
                r'serum\s+triglycerides?',
                r'trig(?:lyceride)?s?',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (20, 1500),
            'aliases': ['triglycerides', 'tg', 'trg'],
        },
        'troponin': {
            'patterns': [
                r'troponin[\s-]?[it]?',
                r'cardiac\s+troponin',
                r'c?tni?',
                r'trop[\s-]?[it]',
                r'hs[\s-]?troponin',
                r'high[\s-]?sensitivity\s+troponin',
            ],
            'standard_unit': 'ng/mL',
            'valid_range': (0, 50),
            'aliases': ['troponin', 'troponin-i', 'troponin-t', 'ctni', 'hs-troponin'],
        },
        'ck_mb': {
            'patterns': [
                r'ck[\s-]?mb',
                r'creatine\s+kinase[\s-]?mb',
                r'cpk[\s-]?mb',
                r'ck\s+mb\s+mass',
            ],
            'standard_unit': 'U/L',
            'valid_range': (0, 500),
            'aliases': ['ck-mb', 'cpk-mb', 'creatine kinase mb'],
        },
        'hs_crp': {
            'patterns': [
                r'(?:hs|high[\s-]?sensitivity)[\s-]?c[\s-]?reactive\s+protein',
                r'hs[\s-]?crp',
                r'high[\s-]?sensitivity\s+crp',
                r'c[\s-]?reactive\s+protein[\s,]+hs',
                r'ultra[\s-]?sensitive\s+crp',
            ],
            'standard_unit': 'mg/L',
            'valid_range': (0, 100),
            'aliases': ['hs-crp', 'high sensitivity crp', 'us-crp'],
        },
        'homocysteine': {
            'patterns': [
                r'homocysteine',
                r'homo[\s-]?cysteine',
                r'hcy',
                r'serum\s+homocysteine',
            ],
            'standard_unit': 'µmol/L',
            'valid_range': (0, 100),
            'aliases': ['homocysteine', 'hcy'],
        },
        'ecg_result': {
            'patterns': [
                r'ecg[\s-]?(?:result|finding|interpretation)?',
                r'ekg[\s-]?(?:result|finding|interpretation)?',
                r'electrocardiogram',
                r'12[\s-]?lead\s+ecg',
            ],
            'standard_unit': '',
            'valid_range': None,
            'aliases': ['ecg', 'ekg', 'electrocardiogram'],
            'is_qualitative': True,
        },
    }
    
    # =========================================================================
    # HYPERTENSION FEATURES
    # =========================================================================
    HYPERTENSION_FEATURES = {
        'systolic_bp': {
            'patterns': [
                r'systolic(?:\s+(?:blood\s+)?pressure)?',
                r'sbp',
                r'(?:bp|blood\s+pressure)[\s:]+(\d+)\s*/\s*\d+',  # BP: 120/80 format
                r'sys(?:tolic)?[\s-]?(?:bp|pressure)?',
            ],
            'standard_unit': 'mmHg',
            'valid_range': (60, 260),
            'aliases': ['systolic', 'sbp', 'systolic bp'],
        },
        'diastolic_bp': {
            'patterns': [
                r'diastolic(?:\s+(?:blood\s+)?pressure)?',
                r'dbp',
                r'(?:bp|blood\s+pressure)[\s:]+\d+\s*/\s*(\d+)',  # BP: 120/80 format
                r'dia(?:stolic)?[\s-]?(?:bp|pressure)?',
            ],
            'standard_unit': 'mmHg',
            'valid_range': (30, 160),
            'aliases': ['diastolic', 'dbp', 'diastolic bp'],
        },
        'pulse_rate': {
            'patterns': [
                r'pulse(?:\s+rate)?',
                r'heart\s+rate',
                r'\bhr\b(?!\s+(?:min|hour))',
                r'pr(?:\s+rate)?',
                r'bpm',
            ],
            'standard_unit': 'bpm',
            'valid_range': (30, 250),
            'aliases': ['pulse', 'heart rate', 'hr', 'pulse rate'],
        },
        'map_bp': {
            'patterns': [
                r'mean\s+arterial\s+pressure',
                r'\bmap\b(?!\s+(?:of|to|from))',
                r'arterial\s+pressure[\s,]+mean',
            ],
            'standard_unit': 'mmHg',
            'valid_range': (40, 180),
            'aliases': ['map', 'mean arterial pressure'],
        },
        'serum_sodium': {
            'patterns': [
                r'(?:serum\s+)?sodium',
                r'\bna\b(?:\+)?',
                r'sodium[\s,]+serum',
                r's\.?\s*sodium',
            ],
            'standard_unit': 'mEq/L',
            'valid_range': (100, 180),
            'aliases': ['sodium', 'na', 'serum sodium'],
        },
        'serum_potassium': {
            'patterns': [
                r'(?:serum\s+)?potassium',
                r'\bk\b(?:\+)?(?!\s+(?:factor|channel))',
                r'potassium[\s,]+serum',
                r's\.?\s*potassium',
            ],
            'standard_unit': 'mEq/L',
            'valid_range': (1.5, 9.0),
            'aliases': ['potassium', 'k', 'serum potassium'],
        },
        'serum_creatinine': {
            'patterns': [
                r'(?:serum\s+)?creatinine',
                r's\.?\s*creatinine',
                r'creatinine[\s,]+serum',
                r'\bcr\b(?!\s+(?:imaging|scan))',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (0.2, 15.0),
            'aliases': ['creatinine', 'serum creatinine', 'cr'],
        },
    }
    
    # =========================================================================
    # CHOLESTEROL / LIPID DISORDER FEATURES
    # =========================================================================
    CHOLESTEROL_FEATURES = {
        'total_cholesterol': {
            'patterns': [
                r'total\s+cholesterol',
                r'cholesterol[\s,]+total',
                r'serum\s+cholesterol',
                r'\btc\b(?!\s*(?:scan|scanner))',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (50, 500),
            'aliases': ['total cholesterol', 'tc'],
        },
        'ldl_cholesterol': {
            'patterns': [
                r'\bldl\b(?:\s*[-]?\s*(?:cholesterol|c))?',
                r'low\s+density\s+lipoprotein(?:\s+cholesterol)?',
                r'ldl[-\s]?c\b',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (20, 400),
            'aliases': ['ldl', 'ldl-c'],
        },
        'hdl_cholesterol': {
            'patterns': [
                r'\bhdl\b(?:\s*[-]?\s*(?:cholesterol|c))?',
                r'high\s+density\s+lipoprotein(?:\s+cholesterol)?',
                r'hdl[-\s]?c\b',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (10, 150),
            'aliases': ['hdl', 'hdl-c'],
        },
        'triglycerides': {
            'patterns': [
                r'triglycerides?',
                r'\btg\b(?!\s*(?:antibody|ab))',
                r'\btrg\b',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (20, 1500),
            'aliases': ['triglycerides', 'tg'],
        },
        'vldl': {
            'patterns': [
                r'\bvldl\b(?:\s*[-]?\s*(?:cholesterol|c))?',
                r'very\s+low\s+density\s+lipoprotein(?:\s+cholesterol)?',
                r'vldl[-\s]?c\b',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (5, 100),
            'aliases': ['vldl', 'vldl-c'],
        },
        'non_hdl_cholesterol': {
            'patterns': [
                r'non[\s-]?hdl(?:\s+cholesterol)?',
                r'non[\s-]?hdl[\s-]?c',
                r'cholesterol[\s,]+non[\s-]?hdl',
            ],
            'standard_unit': 'mg/dL',
            'valid_range': (30, 400),
            'aliases': ['non-hdl cholesterol', 'non-hdl-c'],
        },
        'cholesterol_hdl_ratio': {
            'patterns': [
                r'(?:total\s+)?cholesterol[\s/:-]+hdl\s+ratio',
                r'tc[\s/:-]+hdl\s+ratio',
                r'chol[\s/:-]+hdl\s+ratio',
                r'cholesterol\s+ratio',
                r'tc[\s/]hdl',
            ],
            'standard_unit': 'ratio',
            'valid_range': (1, 15),
            'aliases': ['cholesterol/hdl ratio', 'tc/hdl ratio'],
        },
    }
    
    # =========================================================================
    # ALL FEATURES BY DISEASE
    # =========================================================================
    DISEASE_FEATURES = {
        'diabetes': DIABETES_FEATURES,
        'heart_disease': HEART_DISEASE_FEATURES,
        'hypertension': HYPERTENSION_FEATURES,
        'cholesterol': CHOLESTEROL_FEATURES,
    }
    
    # =========================================================================
    # UNIT PATTERNS AND CONVERSIONS
    # =========================================================================
    UNIT_PATTERNS = {
        # Concentration units
        'mg/dL': [r'mg/?dl', r'mg/dL', r'mgdl', r'mg\s+per\s+dl'],
        'mmol/L': [r'mmol/?l', r'mmol/L', r'mmoll'],
        'mg/L': [r'mg/?l(?!t)', r'mg/L'],
        'g/dL': [r'g/?dl', r'g/dL', r'gm/?dl'],
        'µg/dL': [r'µg/?dl', r'ug/?dl', r'mcg/?dl', r'µg/dL'],
        'µmol/L': [r'µmol/?l', r'umol/?l', r'µmol/L'],
        'ng/mL': [r'ng/?ml', r'ng/mL'],
        'pg/mL': [r'pg/?ml', r'pg/mL'],
        
        # Enzyme units
        'U/L': [r'u/?l', r'U/L', r'iu/?l', r'IU/L'],
        'mIU/L': [r'miu/?l', r'mIU/L', r'µiu/?ml'],
        'µIU/mL': [r'µiu/?ml', r'uiu/?ml', r'µIU/mL'],
        
        # Pressure units
        'mmHg': [r'mmhg', r'mm\s*hg', r'mm\s+of\s+hg'],
        
        # Electrolyte units
        'mEq/L': [r'meq/?l', r'mEq/L', r'mmol/?l'],
        
        # Other units
        '%': [r'%', r'percent', r'pct'],
        'ratio': [r'ratio', r':'],
        'bpm': [r'bpm', r'beats?\s*(?:per|/)\s*min(?:ute)?', r'/min'],
    }
    
    # Unit conversion factors (from_unit, to_unit) -> conversion factor or function
    UNIT_CONVERSIONS = {
        # Glucose: mmol/L to mg/dL
        ('glucose', 'mmol/L', 'mg/dL'): 18.018,
        ('glucose', 'mg/dL', 'mmol/L'): 0.0555,
        
        # Cholesterol: mmol/L to mg/dL
        ('cholesterol', 'mmol/L', 'mg/dL'): 38.67,
        ('cholesterol', 'mg/dL', 'mmol/L'): 0.0259,
        
        # LDL/HDL: mmol/L to mg/dL
        ('ldl', 'mmol/L', 'mg/dL'): 38.67,
        ('hdl', 'mmol/L', 'mg/dL'): 38.67,
        
        # Triglycerides: mmol/L to mg/dL
        ('triglycerides', 'mmol/L', 'mg/dL'): 88.57,
        ('triglycerides', 'mg/dL', 'mmol/L'): 0.0113,
        
        # Creatinine: µmol/L to mg/dL
        ('creatinine', 'µmol/L', 'mg/dL'): 0.0113,
        ('creatinine', 'mg/dL', 'µmol/L'): 88.4,
        
        # HbA1c: mmol/mol to % (NGSP)
        ('hba1c', 'mmol/mol', '%'): lambda x: (x / 10.929) + 2.15,
        ('hba1c', '%', 'mmol/mol'): lambda x: (x - 2.15) * 10.929,
    }


# =============================================================================
# Main Extractor Class
# =============================================================================

class MedicalFeatureExtractor:
    """
    Production-grade medical feature extractor for lab reports.
    
    This class handles:
    - Multi-disease feature extraction from PDF text and tables
    - Robust regex matching with label normalization
    - Unit detection and conversion
    - Confidence scoring
    - Structured output for ML model input
    
    Example Usage:
        >>> extractor = MedicalFeatureExtractor()
        >>> result = extractor.extract_all_features(text, tables)
        >>> diabetes_features = result['diabetes']
        >>> heart_features = result['heart_disease']
    """
    
    def __init__(self, debug: bool = False):
        """
        Initialize the extractor.
        
        Args:
            debug: Enable debug logging for matched text
        """
        self.debug = debug
        self.config = FeatureConfig()
        self._compile_patterns()
        self._extraction_log: List[Dict[str, Any]] = []
        
    def _compile_patterns(self):
        """Compile all regex patterns for efficiency."""
        self.compiled_patterns: Dict[str, Dict[str, List[re.Pattern]]] = {}
        
        for disease, features in self.config.DISEASE_FEATURES.items():
            self.compiled_patterns[disease] = {}
            for feature_name, feature_config in features.items():
                self.compiled_patterns[disease][feature_name] = [
                    re.compile(pattern, re.IGNORECASE | re.MULTILINE)
                    for pattern in feature_config['patterns']
                ]
        
        # Compile unit patterns
        self.compiled_unit_patterns: Dict[str, List[re.Pattern]] = {}
        for unit, patterns in self.config.UNIT_PATTERNS.items():
            self.compiled_unit_patterns[unit] = [
                re.compile(rf'\b{p}\b', re.IGNORECASE)
                for p in patterns
            ]
    
    def _log_extraction(self, feature: str, raw_text: str, value: Any, 
                        confidence: ExtractionConfidence, source: str):
        """Log extraction for debugging."""
        if self.debug:
            log_entry = {
                'feature': feature,
                'raw_text': raw_text[:100] if raw_text else '',
                'extracted_value': value,
                'confidence': confidence.value,
                'source': source
            }
            self._extraction_log.append(log_entry)
            logger.debug(f"Extracted {feature}: {value} from '{raw_text[:50]}...'")
    
    def _detect_unit(self, text: str) -> Tuple[str, str]:
        """
        Detect unit from text string.
        
        Args:
            text: Text containing potential unit
            
        Returns:
            Tuple of (normalized_unit, original_unit)
        """
        if not text:
            return '', ''
        
        text_lower = text.lower()
        
        for unit, patterns in self.compiled_unit_patterns.items():
            for pattern in patterns:
                match = pattern.search(text_lower)
                if match:
                    return unit, match.group()
        
        return '', ''
    
    def _convert_unit(self, value: float, feature_name: str, 
                      from_unit: str, to_unit: str) -> float:
        """
        Convert value between units.
        
        Args:
            value: Numeric value to convert
            feature_name: Name of the feature (for lookup)
            from_unit: Source unit
            to_unit: Target unit
            
        Returns:
            Converted value (or original if no conversion available)
        """
        if from_unit == to_unit or not from_unit or not to_unit:
            return value
        
        # Normalize feature name for lookup
        feature_base = feature_name.lower().replace('_', '')
        if 'glucose' in feature_base:
            feature_base = 'glucose'
        elif 'cholesterol' in feature_base or feature_base in ['ldl', 'hdl', 'vldl']:
            feature_base = 'cholesterol' if 'cholesterol' in feature_base else feature_base
        elif 'triglyceride' in feature_base:
            feature_base = 'triglycerides'
        elif 'creatinine' in feature_base:
            feature_base = 'creatinine'
        elif 'hba1c' in feature_base or 'a1c' in feature_base:
            feature_base = 'hba1c'
        
        # Look up conversion
        key = (feature_base, from_unit, to_unit)
        if key in self.config.UNIT_CONVERSIONS:
            factor = self.config.UNIT_CONVERSIONS[key]
            if callable(factor):
                return factor(value)
            return value * factor
        
        return value
    
    def _extract_numeric_value(self, text: str) -> Tuple[Optional[float], str]:
        """
        Extract numeric value from text.
        
        Handles formats like:
        - Simple: "126", "5.7"
        - With units: "126 mg/dL", "5.7%"
        - Ranges: "120-130" (takes average)
        - Blood pressure: "120/80" (handled separately)
        
        Args:
            text: Text containing potential numeric value
            
        Returns:
            Tuple of (numeric_value, matched_text)
        """
        if not text:
            return None, ''
        
        # Pattern for various numeric formats
        patterns = [
            # Standard decimal number
            r'([0-9]+(?:\.[0-9]+)?)',
            # Number with comma thousands separator
            r'([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?)',
            # Range (take first value)
            r'([0-9]+(?:\.[0-9]+)?)\s*[-–—to]\s*[0-9]+(?:\.[0-9]+)?',
            # Less than / Greater than
            r'[<>]\s*([0-9]+(?:\.[0-9]+)?)',
        ]
        
        for pattern in patterns:
            match = re.search(pattern, text)
            if match:
                try:
                    value_str = match.group(1).replace(',', '')
                    return float(value_str), match.group()
                except (ValueError, IndexError):
                    continue
        
        return None, ''
    
    def _extract_blood_pressure(self, text: str) -> Tuple[Optional[float], Optional[float], str]:
        """
        Extract blood pressure values from common formats.
        
        Handles:
        - "120/80", "120/80 mmHg"
        - "BP: 120/80"
        - "Systolic 120, Diastolic 80"
        
        Args:
            text: Text containing blood pressure
            
        Returns:
            Tuple of (systolic, diastolic, matched_text)
        """
        if not text:
            return None, None, ''
        
        # Pattern: number/number format
        bp_pattern = r'(\d{2,3})\s*[/\\]\s*(\d{2,3})'
        match = re.search(bp_pattern, text)
        if match:
            try:
                systolic = float(match.group(1))
                diastolic = float(match.group(2))
                # Validate ranges
                if 60 <= systolic <= 260 and 30 <= diastolic <= 160:
                    return systolic, diastolic, match.group()
            except ValueError:
                pass
        
        return None, None, ''
    
    def _validate_value(self, value: float, valid_range: Tuple[float, float]) -> bool:
        """Check if value is within valid range."""
        if valid_range is None:
            return True
        min_val, max_val = valid_range
        return min_val <= value <= max_val
    
    def _extract_feature_from_text(self, text: str, feature_name: str, 
                                   feature_config: Dict[str, Any],
                                   patterns: List[re.Pattern]) -> ExtractedValue:
        """
        Extract a single feature from text.
        
        Args:
            text: Raw text to search
            feature_name: Name of the feature
            feature_config: Configuration for this feature
            patterns: Compiled regex patterns
            
        Returns:
            ExtractedValue object
        """
        result = ExtractedValue()
        
        if not text:
            return result
        
        standard_unit = feature_config.get('standard_unit', '')
        valid_range = feature_config.get('valid_range')
        is_qualitative = feature_config.get('is_qualitative', False)
        
        # Try each pattern
        for pattern in patterns:
            matches = pattern.finditer(text)
            for match in matches:
                match_start = max(0, match.start() - 5)
                match_end = min(len(text), match.end() + 50)
                context = text[match_start:match_end]
                
                # Extract numeric value from context
                value, value_text = self._extract_numeric_value(context[match.end() - match_start:])
                
                if value is None:
                    # Try looking for value before the pattern (table format)
                    pre_context = text[max(0, match.start() - 30):match.start()]
                    value, value_text = self._extract_numeric_value(pre_context)
                
                if value is not None:
                    # Detect and normalize unit
                    detected_unit, original_unit = self._detect_unit(context)
                    
                    # Convert if needed
                    conversion_applied = False
                    if detected_unit and detected_unit != standard_unit and standard_unit:
                        converted_value = self._convert_unit(value, feature_name, 
                                                            detected_unit, standard_unit)
                        if converted_value != value:
                            value = converted_value
                            conversion_applied = True
                    
                    # Validate value
                    if not self._validate_value(value, valid_range):
                        continue
                    
                    # Determine confidence
                    confidence = ExtractionConfidence.HIGH
                    if conversion_applied:
                        confidence = ExtractionConfidence.MEDIUM
                    
                    result = ExtractedValue(
                        value=value,
                        raw_text=context.strip(),
                        unit=standard_unit or detected_unit,
                        confidence=confidence,
                        source='text',
                        original_unit=original_unit,
                        conversion_applied=conversion_applied
                    )
                    
                    self._log_extraction(feature_name, context, value, confidence, 'text')
                    return result
        
        return result
    
    def _extract_feature_from_table(self, tables: List[List[List[str]]], 
                                    feature_name: str,
                                    feature_config: Dict[str, Any]) -> ExtractedValue:
        """
        Extract a single feature from tabular data.
        
        Args:
            tables: List of extracted tables (each table is a 2D list)
            feature_name: Name of the feature
            feature_config: Configuration for this feature
            
        Returns:
            ExtractedValue object
        """
        result = ExtractedValue()
        
        if not tables:
            return result
        
        aliases = feature_config.get('aliases', [])
        standard_unit = feature_config.get('standard_unit', '')
        valid_range = feature_config.get('valid_range')
        
        # Create search terms
        search_terms = [feature_name.replace('_', ' ')] + aliases
        
        for table in tables:
            if not table:
                continue
            
            for row in table:
                if not row or len(row) < 2:
                    continue
                
                # Check first column for test name
                test_name = str(row[0]).lower().strip() if row[0] else ''
                
                for term in search_terms:
                    if term.lower() in test_name:
                        # Found matching row - extract value
                        value_cell = str(row[1]) if len(row) > 1 and row[1] else ''
                        value, value_text = self._extract_numeric_value(value_cell)
                        
                        if value is not None:
                            # Detect unit
                            unit_cell = str(row[2]) if len(row) > 2 and row[2] else value_cell
                            detected_unit, original_unit = self._detect_unit(unit_cell)
                            
                            # Convert if needed
                            conversion_applied = False
                            if detected_unit and detected_unit != standard_unit and standard_unit:
                                converted_value = self._convert_unit(value, feature_name,
                                                                    detected_unit, standard_unit)
                                if converted_value != value:
                                    value = converted_value
                                    conversion_applied = True
                            
                            # Validate
                            if not self._validate_value(value, valid_range):
                                continue
                            
                            result = ExtractedValue(
                                value=value,
                                raw_text=f"{row[0]}: {value_cell}",
                                unit=standard_unit or detected_unit,
                                confidence=ExtractionConfidence.HIGH,
                                source='table',
                                original_unit=original_unit,
                                conversion_applied=conversion_applied
                            )
                            
                            self._log_extraction(feature_name, str(row), value, 
                                               ExtractionConfidence.HIGH, 'table')
                            return result
        
        return result
    
    def _extract_bp_features(self, text: str, tables: List[List[List[str]]]) -> Dict[str, ExtractedValue]:
        """
        Special handling for blood pressure extraction.
        
        Args:
            text: Raw text
            tables: Extracted tables
            
        Returns:
            Dictionary with systolic_bp and diastolic_bp
        """
        result = {
            'systolic_bp': ExtractedValue(),
            'diastolic_bp': ExtractedValue()
        }
        
        # Try to extract from BP pattern in text
        bp_patterns = [
            r'(?:blood\s+pressure|b\.?p\.?|bp)[\s:]+(\d{2,3})\s*[/\\]\s*(\d{2,3})',
            r'(\d{2,3})\s*[/\\]\s*(\d{2,3})\s*(?:mm\s*hg)?',
        ]
        
        for pattern in bp_patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                try:
                    systolic = float(match.group(1))
                    diastolic = float(match.group(2))
                    
                    if 60 <= systolic <= 260 and 30 <= diastolic <= 160:
                        result['systolic_bp'] = ExtractedValue(
                            value=systolic,
                            raw_text=match.group(),
                            unit='mmHg',
                            confidence=ExtractionConfidence.HIGH,
                            source='text'
                        )
                        result['diastolic_bp'] = ExtractedValue(
                            value=diastolic,
                            raw_text=match.group(),
                            unit='mmHg',
                            confidence=ExtractionConfidence.HIGH,
                            source='text'
                        )
                        return result
                except (ValueError, IndexError):
                    continue
        
        return result
    
    def extract_disease_features(self, disease: str, text: str, 
                                 tables: List[List[List[str]]] = None) -> DiseaseFeatureSet:
        """
        Extract all features for a specific disease.
        
        Args:
            disease: Disease name ('diabetes', 'heart_disease', etc.)
            text: Raw text from report
            tables: Extracted tables from report
            
        Returns:
            DiseaseFeatureSet with all extracted features
        """
        if disease not in self.config.DISEASE_FEATURES:
            raise ValueError(f"Unknown disease: {disease}. Available: {list(self.config.DISEASE_FEATURES.keys())}")
        
        feature_set = DiseaseFeatureSet(disease_name=disease)
        disease_config = self.config.DISEASE_FEATURES[disease]
        compiled = self.compiled_patterns[disease]
        
        # Special handling for blood pressure in hypertension
        if disease == 'hypertension':
            bp_results = self._extract_bp_features(text, tables or [])
            for bp_feature, extracted in bp_results.items():
                if extracted.is_valid():
                    feature_set.features[bp_feature] = extracted
        
        # Extract each feature
        for feature_name, feature_config in disease_config.items():
            # Skip BP features if already extracted
            if feature_name in ['systolic_bp', 'diastolic_bp'] and feature_name in feature_set.features:
                continue
            
            patterns = compiled[feature_name]
            
            # Try text extraction first
            extracted = self._extract_feature_from_text(text, feature_name, feature_config, patterns)
            
            # Try table extraction if text didn't work
            if not extracted.is_valid() and tables:
                extracted = self._extract_feature_from_table(tables, feature_name, feature_config)
            
            # Store result (even if missing - for tracking)
            feature_set.features[feature_name] = extracted
        
        return feature_set
    
    def extract_all_features(self, text: str, 
                            tables: List[List[List[str]]] = None) -> Dict[str, DiseaseFeatureSet]:
        """
        Extract all features for all diseases.
        
        Args:
            text: Raw text from report
            tables: Extracted tables from report
            
        Returns:
            Dictionary mapping disease names to DiseaseFeatureSet
        """
        results = {}
        
        for disease in self.config.DISEASE_FEATURES.keys():
            results[disease] = self.extract_disease_features(disease, text, tables)
        
        return results
    
    def extract_to_json(self, text: str, 
                       tables: List[List[List[str]]] = None) -> Dict[str, Any]:
        """
        Extract all features and return as JSON-serializable dictionary.
        
        This is the main entry point for the extraction pipeline.
        
        Args:
            text: Raw text from report
            tables: Extracted tables from report
            
        Returns:
            JSON-serializable dictionary with all extracted features
        """
        all_features = self.extract_all_features(text, tables)
        
        result = {}
        for disease, feature_set in all_features.items():
            result[disease] = feature_set.to_dict()
        
        # Add metadata
        result['_metadata'] = {
            'extraction_log': self._extraction_log if self.debug else [],
            'total_features_extracted': sum(
                feature_set.to_dict()['_extraction_summary']['extracted_count']
                for feature_set in all_features.values()
            ),
            'diseases_analyzed': list(all_features.keys())
        }
        
        return result
    
    def get_ml_features(self, text: str, 
                       tables: List[List[List[str]]] = None) -> Dict[str, Dict[str, Optional[float]]]:
        """
        Extract features formatted for ML model input.
        
        Returns only numeric values organized by disease.
        
        Args:
            text: Raw text from report
            tables: Extracted tables from report
            
        Returns:
            Dictionary of disease -> {feature_name: value}
        """
        all_features = self.extract_all_features(text, tables)
        
        result = {}
        for disease, feature_set in all_features.items():
            result[disease] = feature_set.get_ml_features()
        
        return result
    
    def get_extraction_log(self) -> List[Dict[str, Any]]:
        """Get the extraction log for debugging."""
        return self._extraction_log
    
    def clear_extraction_log(self):
        """Clear the extraction log."""
        self._extraction_log = []


# =============================================================================
# Backward Compatibility Layer
# =============================================================================

class LegacyExtractor:
    """
    Backward compatible wrapper for single-parameter extraction.
    
    Maintains API compatibility with the original PDFExtractor while
    leveraging the new multi-disease extraction capabilities.
    """
    
    def __init__(self):
        """Initialize legacy extractor."""
        self.extractor = MedicalFeatureExtractor()
    
    def extract_parameters(self, text: str) -> Dict[str, Any]:
        """
        Extract parameters in the legacy format.
        
        Args:
            text: Raw text from PDF
            
        Returns:
            Dictionary in legacy format {param_name: {'value': x, 'unit': y}}
        """
        result = {}
        
        if not text:
            return result
        
        # Use new extractor
        all_features = self.extractor.extract_all_features(text, None)
        
        # Flatten to legacy format
        for disease, feature_set in all_features.items():
            for feature_name, extracted in feature_set.features.items():
                if extracted.is_valid():
                    # Map to legacy parameter names
                    legacy_name = self._map_to_legacy_name(feature_name)
                    result[legacy_name] = {
                        'value': extracted.value,
                        'unit': extracted.unit,
                        'raw_text': extracted.raw_text
                    }
        
        return result
    
    def _map_to_legacy_name(self, feature_name: str) -> str:
        """Map new feature names to legacy names."""
        mapping = {
            'fasting_glucose': 'glucose',
            'random_glucose': 'glucose',
            'total_cholesterol': 'cholesterol',
            'ldl_cholesterol': 'ldl',
            'hdl_cholesterol': 'hdl',
            'systolic_bp': 'blood_pressure_systolic',
            'diastolic_bp': 'blood_pressure_diastolic',
            'serum_creatinine': 'creatinine',
        }
        return mapping.get(feature_name, feature_name)


# =============================================================================
# Utility Functions
# =============================================================================

def extract_medical_features(text: str, tables: List = None, 
                            disease: str = None, debug: bool = False) -> Dict[str, Any]:
    """
    Convenience function for medical feature extraction.
    
    Args:
        text: Raw text from medical report
        tables: Extracted tables (optional)
        disease: Specific disease to extract for (optional, extracts all if None)
        debug: Enable debug logging
        
    Returns:
        Extracted features as JSON-serializable dictionary
    """
    extractor = MedicalFeatureExtractor(debug=debug)
    
    if disease:
        feature_set = extractor.extract_disease_features(disease, text, tables)
        return {disease: feature_set.to_dict()}
    
    return extractor.extract_to_json(text, tables)


def get_supported_diseases() -> List[str]:
    """Get list of supported diseases."""
    return list(FeatureConfig.DISEASE_FEATURES.keys())


def get_disease_features(disease: str) -> List[str]:
    """Get list of features for a specific disease."""
    if disease not in FeatureConfig.DISEASE_FEATURES:
        raise ValueError(f"Unknown disease: {disease}")
    return list(FeatureConfig.DISEASE_FEATURES[disease].keys())


# =============================================================================
# Module Exports
# =============================================================================

__all__ = [
    'MedicalFeatureExtractor',
    'ExtractedValue',
    'DiseaseFeatureSet',
    'ExtractionConfidence',
    'FeatureConfig',
    'LegacyExtractor',
    'extract_medical_features',
    'get_supported_diseases',
    'get_disease_features',
]
