"""
=============================================================================
EarlyCare - Medical Entity Extractor with NER Support
=============================================================================
This module provides advanced Named Entity Recognition (NER) capabilities
for extracting medical entities from clinical text, including:
- Medical test names and values
- Patient demographics
- Diagnoses and conditions
- Medications and dosages
- Date and time information

Author: EarlyCare ML Team
Version: 2.0.0
=============================================================================
"""

import re
from typing import Dict, List, Tuple, Optional, Any, Set
from dataclasses import dataclass
from enum import Enum
import json

# Try to import spaCy for advanced NER
try:
    import spacy
    from spacy.tokens import Doc, Span
    SPACY_AVAILABLE = True
except ImportError:
    SPACY_AVAILABLE = False
    print("Warning: spaCy not available. Using regex-based extraction.")


class EntityType(Enum):
    """Enumeration of medical entity types."""
    TEST_NAME = "test_name"
    TEST_VALUE = "test_value"
    UNIT = "unit"
    DATE = "date"
    PATIENT_INFO = "patient_info"
    DIAGNOSIS = "diagnosis"
    MEDICATION = "medication"
    BODY_PART = "body_part"
    SYMPTOM = "symptom"
    CONDITION = "condition"


@dataclass
class MedicalEntity:
    """
    Data class representing an extracted medical entity.
    
    Attributes:
        text: The actual text of the entity
        entity_type: Type of the entity (from EntityType enum)
        start: Start character position in original text
        end: End character position in original text
        confidence: Confidence score (0.0 to 1.0)
        metadata: Additional metadata about the entity
    """
    text: str
    entity_type: EntityType
    start: int
    end: int
    confidence: float = 1.0
    metadata: Dict[str, Any] = None
    
    def __post_init__(self):
        if self.metadata is None:
            self.metadata = {}
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert entity to dictionary."""
        return {
            'text': self.text,
            'type': self.entity_type.value,
            'start': self.start,
            'end': self.end,
            'confidence': self.confidence,
            'metadata': self.metadata
        }


class MedicalEntityExtractor:
    """
    Advanced medical entity extractor with NER capabilities.
    
    This class provides comprehensive entity extraction from clinical text,
    supporting both rule-based (regex) and ML-based (spaCy) extraction methods.
    
    Features:
    - Named Entity Recognition for medical terms
    - Test name and value extraction
    - Date and time extraction
    - Patient demographics extraction
    - Diagnosis and condition extraction
    
    Example Usage:
        >>> extractor = MedicalEntityExtractor()
        >>> entities = extractor.extract_all("Glucose: 126 mg/dL, HbA1c: 6.5%")
        >>> for entity in entities:
        ...     print(f"{entity.text}: {entity.entity_type.value}")
    """
    
    # =========================================================================
    # Medical Test Patterns for Regex-based Extraction
    # =========================================================================
    TEST_PATTERNS = {
        'glucose': [
            r'(?:fasting\s+)?(?:blood\s+)?(?:sugar|glucose)(?:\s*\([^)]*\))?',
            r'\bfbs\b', r'\brbs\b', r'\bppbs\b'
        ],
        'hba1c': [
            r'\bhba1c\b', r'hemoglobin\s+a1c', r'glycated\s+hemoglobin',
            r'glycosylated\s+hemoglobin', r'\ba1c\b'
        ],
        'cholesterol': [
            r'total\s+cholesterol', r'cholesterol\s+total',
            r'serum\s+cholesterol', r'\btc\b(?!\s*scan)'
        ],
        'ldl': [
            r'\bldl\b(?:\s+cholesterol)?', r'low\s+density\s+lipoprotein'
        ],
        'hdl': [
            r'\bhdl\b(?:\s+cholesterol)?', r'high\s+density\s+lipoprotein'
        ],
        'triglycerides': [
            r'triglycerides?', r'\btg\b', r'\btrg\b'
        ],
        'blood_pressure': [
            r'blood\s+pressure', r'\bbp\b', r'b\.p\.?',
            r'systolic', r'diastolic'
        ],
        'creatinine': [
            r'(?:serum\s+)?creatinine'
        ],
        'bun': [
            r'blood\s+urea\s+nitrogen', r'\bbun\b'
        ],
        'hemoglobin': [
            r'hemoglobin(?!\s+a1c)', r'\bhgb\b', r'\bhb\b(?!\s*a1c)'
        ],
        'bmi': [
            r'body\s+mass\s+index', r'\bbmi\b'
        ],
        'egfr': [
            r'(?:estimated\s+)?glomerular\s+filtration\s+rate', r'\begfr\b', r'\bgfr\b'
        ],
        'ast': [
            r'aspartate\s+aminotransferase', r'\bast\b', r'\bsgot\b'
        ],
        'alt': [
            r'alanine\s+aminotransferase', r'\balt\b', r'\bsgpt\b'
        ],
        'tsh': [
            r'thyroid\s+stimulating\s+hormone', r'\btsh\b'
        ],
        'uric_acid': [
            r'uric\s+acid', r'\bua\b'
        ],
        'albumin': [
            r'(?:serum\s+)?albumin'
        ],
        'bilirubin': [
            r'(?:total\s+)?bilirubin'
        ],
    }
    
    # =========================================================================
    # Diagnosis/Condition Patterns
    # =========================================================================
    CONDITION_PATTERNS = [
        r'\bdiabetes(?:\s+mellitus)?\b',
        r'\btype\s+[12]\s+diabetes\b',
        r'\bhypertension\b',
        r'\bhyperlipidemia\b',
        r'\bdyslipidemia\b',
        r'\bobesity\b',
        r'\banemia\b',
        r'\bhypothyroidism\b',
        r'\bhyperthyroidism\b',
        r'\bchronic\s+kidney\s+disease\b',
        r'\bckd\b',
        r'\bcoronary\s+artery\s+disease\b',
        r'\bcad\b',
        r'\bheart\s+failure\b',
        r'\bstroke\b',
        r'\batrial\s+fibrillation\b',
        r'\ba-?fib\b',
    ]
    
    # =========================================================================
    # Unit Patterns
    # =========================================================================
    UNIT_PATTERNS = [
        r'mg/dL', r'mg/dl', r'mmol/L', r'mmol/l',
        r'g/dL', r'g/dl', r'g/L', r'g/l',
        r'µg/dL', r'ug/dL', r'µmol/L',
        r'mL/min', r'ml/min',
        r'mmHg', r'mm\s*Hg',
        r'kg/m[²2]', r'kg/m2',
        r'IU/L', r'U/L', r'mIU/L',
        r'/mm[³3]', r'/cumm', r'/µL',
        r'%', r'percent',
        r'mg', r'g', r'kg', r'mcg', r'µg',
    ]
    
    # =========================================================================
    # Date Patterns
    # =========================================================================
    DATE_PATTERNS = [
        r'\d{1,2}[/-]\d{1,2}[/-]\d{2,4}',  # DD/MM/YYYY, MM/DD/YYYY
        r'\d{4}[/-]\d{1,2}[/-]\d{1,2}',  # YYYY-MM-DD
        r'\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|'
        r'Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|'
        r'Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}\b',  # Month DD, YYYY
        r'\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|'
        r'Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|'
        r'Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}',  # DD Month YYYY
    ]
    
    def __init__(self, use_spacy: bool = True, spacy_model: str = "en_core_web_sm"):
        """
        Initialize the Medical Entity Extractor.
        
        Args:
            use_spacy: Whether to use spaCy for NER (if available)
            spacy_model: Name of the spaCy model to use
        """
        self.use_spacy = use_spacy and SPACY_AVAILABLE
        self.nlp = None
        
        if self.use_spacy:
            try:
                self.nlp = spacy.load(spacy_model)
            except OSError:
                print(f"Warning: spaCy model '{spacy_model}' not found. Using regex only.")
                self.use_spacy = False
        
        # Compile regex patterns for efficiency
        self._compile_patterns()
        
        # Track extraction statistics
        self.extraction_stats = {
            'total_entities': 0,
            'by_type': {}
        }
    
    def _compile_patterns(self):
        """Compile all regex patterns for efficiency."""
        self.compiled_test_patterns = {}
        for test_name, patterns in self.TEST_PATTERNS.items():
            self.compiled_test_patterns[test_name] = [
                re.compile(p, re.IGNORECASE) for p in patterns
            ]
        
        self.compiled_condition_patterns = [
            re.compile(p, re.IGNORECASE) for p in self.CONDITION_PATTERNS
        ]
        
        self.compiled_unit_patterns = [
            re.compile(rf'\b{p}\b', re.IGNORECASE) for p in self.UNIT_PATTERNS
        ]
        
        self.compiled_date_patterns = [
            re.compile(p, re.IGNORECASE) for p in self.DATE_PATTERNS
        ]
    
    def extract_all(self, text: str) -> List[MedicalEntity]:
        """
        Extract all medical entities from text.
        
        This is the main extraction method that combines multiple
        extraction strategies to find all relevant entities.
        
        Args:
            text: Input medical text
            
        Returns:
            List of MedicalEntity objects
        """
        if not text or not isinstance(text, str):
            return []
        
        entities = []
        
        # Extract different entity types
        entities.extend(self.extract_test_names(text))
        entities.extend(self.extract_test_values(text))
        entities.extend(self.extract_units(text))
        entities.extend(self.extract_dates(text))
        entities.extend(self.extract_conditions(text))
        
        # Use spaCy for additional NER if available
        if self.use_spacy and self.nlp:
            entities.extend(self._spacy_extract(text))
        
        # Remove duplicates and overlapping entities
        entities = self._deduplicate_entities(entities)
        
        # Update statistics
        self._update_stats(entities)
        
        return entities
    
    def extract_dates(self, text: str) -> List[MedicalEntity]:
        """
        Extract dates from text in various formats.
        
        Supports multiple date formats:
        - DD/MM/YYYY, DD-MM-YYYY
        - MM/DD/YYYY, MM-DD-YYYY
        - YYYY-MM-DD
        - Month DD, YYYY
        - DD Month YYYY
        
        Args:
            text: Input text
            
        Returns:
            List of MedicalEntity objects for dates
        """
        entities = []
        
        for pattern in self.compiled_date_patterns:
            for match in pattern.finditer(text):
                entity = MedicalEntity(
                    text=match.group(),
                    entity_type=EntityType.DATE,
                    start=match.start(),
                    end=match.end(),
                    confidence=0.9
                )
                entities.append(entity)
        
        return entities
    
    def extract_test_names(self, text: str) -> List[MedicalEntity]:
        """
        Extract medical test names from text.
        
        Uses pattern matching to identify medical test names
        like glucose, cholesterol, HbA1c, etc.
        
        Args:
            text: Input text
            
        Returns:
            List of MedicalEntity objects for test names
        """
        entities = []
        
        for test_name, patterns in self.compiled_test_patterns.items():
            for pattern in patterns:
                for match in pattern.finditer(text):
                    entity = MedicalEntity(
                        text=match.group(),
                        entity_type=EntityType.TEST_NAME,
                        start=match.start(),
                        end=match.end(),
                        confidence=0.85,
                        metadata={'normalized_name': test_name}
                    )
                    entities.append(entity)
        
        return entities
    
    def extract_test_values(self, text: str) -> List[MedicalEntity]:
        """
        Extract numerical test values with their context.
        
        Identifies numeric values that appear to be test results,
        including their associated units when available.
        
        Args:
            text: Input text
            
        Returns:
            List of MedicalEntity objects for test values
        """
        entities = []
        
        # Pattern: test_name followed by value
        value_pattern = re.compile(
            r'(\w[\w\s]{2,30}?)\s*[:\-=]\s*(\d+(?:\.\d+)?)\s*([a-zA-Z/%µ]+(?:/[a-zA-Z]+)?)?',
            re.IGNORECASE
        )
        
        for match in value_pattern.finditer(text):
            context = match.group(1).strip()
            value = match.group(2)
            unit = match.group(3) if match.group(3) else None
            
            # Check if context contains a known test name
            normalized_test = self._identify_test(context)
            
            if normalized_test:
                entity = MedicalEntity(
                    text=value,
                    entity_type=EntityType.TEST_VALUE,
                    start=match.start(2),
                    end=match.end(2),
                    confidence=0.8,
                    metadata={
                        'test_name': normalized_test,
                        'value': float(value),
                        'unit': unit,
                        'raw_context': context
                    }
                )
                entities.append(entity)
        
        return entities
    
    def extract_units(self, text: str) -> List[MedicalEntity]:
        """
        Extract measurement units from text.
        
        Args:
            text: Input text
            
        Returns:
            List of MedicalEntity objects for units
        """
        entities = []
        
        for pattern in self.compiled_unit_patterns:
            for match in pattern.finditer(text):
                entity = MedicalEntity(
                    text=match.group(),
                    entity_type=EntityType.UNIT,
                    start=match.start(),
                    end=match.end(),
                    confidence=0.95
                )
                entities.append(entity)
        
        return entities
    
    def extract_conditions(self, text: str) -> List[MedicalEntity]:
        """
        Extract medical conditions and diagnoses from text.
        
        Args:
            text: Input text
            
        Returns:
            List of MedicalEntity objects for conditions
        """
        entities = []
        
        for pattern in self.compiled_condition_patterns:
            for match in pattern.finditer(text):
                entity = MedicalEntity(
                    text=match.group(),
                    entity_type=EntityType.CONDITION,
                    start=match.start(),
                    end=match.end(),
                    confidence=0.85
                )
                entities.append(entity)
        
        return entities
    
    def extract_numeric_values(self, text: str) -> List[Tuple[str, float, str]]:
        """
        Extract all numeric values with surrounding context.
        
        Legacy method for backward compatibility.
        
        Args:
            text: Input text
            
        Returns:
            List of (context, value, unit) tuples
        """
        pattern = r'(.{0,30})(\d+\.?\d*)\s*([a-zA-Z/%µ]*(?:/[a-zA-Z]+)?)'
        
        matches = re.findall(pattern, text)
        values = []
        
        for context_before, value, unit in matches:
            try:
                numeric_value = float(value)
                context = (context_before + ' ' + unit).strip()
                values.append((context, numeric_value, unit))
            except ValueError:
                continue
        
        return values
    
    def extract_sentence_containing(self, text: str, keywords: List[str]) -> List[str]:
        """
        Extract sentences containing specific keywords.
        
        Args:
            text: Input text
            keywords: Keywords to search for
            
        Returns:
            List of sentences containing keywords
        """
        # Split on sentence boundaries
        sentences = re.split(r'[.!?]+', text)
        relevant_sentences = []
        
        for sentence in sentences:
            sentence = sentence.strip()
            if not sentence:
                continue
            
            for keyword in keywords:
                if keyword.lower() in sentence.lower():
                    relevant_sentences.append(sentence)
                    break
        
        return relevant_sentences
    
    def extract_context_around_value(self, text: str, value: float, 
                                     context_size: int = 100) -> str:
        """
        Extract text context around a specific value.
        
        Args:
            text: Input text
            value: Value to find context for
            context_size: Number of characters to include on each side
            
        Returns:
            Context string around the value
        """
        # Find the value in text
        value_str = str(value)
        pos = text.find(value_str)
        
        if pos == -1:
            # Try with different formatting
            value_str = f"{value:.1f}"
            pos = text.find(value_str)
        
        if pos == -1:
            return ""
        
        start = max(0, pos - context_size)
        end = min(len(text), pos + len(value_str) + context_size)
        
        return text[start:end]
    
    def _identify_test(self, context: str) -> Optional[str]:
        """
        Identify which medical test a context refers to.
        
        Args:
            context: Text context around a value
            
        Returns:
            Normalized test name or None
        """
        context_lower = context.lower()
        
        for test_name, patterns in self.compiled_test_patterns.items():
            for pattern in patterns:
                if pattern.search(context_lower):
                    return test_name
        
        return None
    
    def _spacy_extract(self, text: str) -> List[MedicalEntity]:
        """
        Use spaCy NER for additional entity extraction.
        
        Args:
            text: Input text
            
        Returns:
            List of MedicalEntity objects from spaCy
        """
        if not self.nlp:
            return []
        
        entities = []
        doc = self.nlp(text)
        
        for ent in doc.ents:
            # Map spaCy entity types to our types
            entity_type_map = {
                'DATE': EntityType.DATE,
                'TIME': EntityType.DATE,
                'PERSON': EntityType.PATIENT_INFO,
                'ORG': EntityType.PATIENT_INFO,
                'QUANTITY': EntityType.TEST_VALUE,
                'CARDINAL': EntityType.TEST_VALUE,
            }
            
            if ent.label_ in entity_type_map:
                entity = MedicalEntity(
                    text=ent.text,
                    entity_type=entity_type_map[ent.label_],
                    start=ent.start_char,
                    end=ent.end_char,
                    confidence=0.7,
                    metadata={'spacy_label': ent.label_}
                )
                entities.append(entity)
        
        return entities
    
    def _deduplicate_entities(self, entities: List[MedicalEntity]) -> List[MedicalEntity]:
        """
        Remove duplicate and overlapping entities.
        
        Prefers entities with higher confidence scores.
        
        Args:
            entities: List of entities
            
        Returns:
            Deduplicated list
        """
        if not entities:
            return []
        
        # Sort by start position and then by confidence (descending)
        sorted_entities = sorted(entities, key=lambda e: (e.start, -e.confidence))
        
        result = []
        last_end = -1
        
        for entity in sorted_entities:
            # Skip if this entity overlaps with the previous one
            if entity.start >= last_end:
                result.append(entity)
                last_end = entity.end
        
        return result
    
    def _update_stats(self, entities: List[MedicalEntity]):
        """Update extraction statistics."""
        self.extraction_stats['total_entities'] = len(entities)
        
        by_type = {}
        for entity in entities:
            type_name = entity.entity_type.value
            by_type[type_name] = by_type.get(type_name, 0) + 1
        
        self.extraction_stats['by_type'] = by_type
    
    def get_stats(self) -> Dict[str, Any]:
        """
        Get extraction statistics.
        
        Returns:
            Dictionary of statistics
        """
        return self.extraction_stats.copy()
    
    def to_structured_data(self, entities: List[MedicalEntity]) -> Dict[str, Any]:
        """
        Convert extracted entities to structured data format.
        
        Groups entities by type and normalizes values
        for downstream ML processing.
        
        Args:
            entities: List of MedicalEntity objects
            
        Returns:
            Structured dictionary of extracted data
        """
        structured = {
            'test_values': {},
            'dates': [],
            'conditions': [],
            'metadata': {}
        }
        
        for entity in entities:
            if entity.entity_type == EntityType.TEST_VALUE:
                test_name = entity.metadata.get('test_name', 'unknown')
                structured['test_values'][test_name] = {
                    'value': entity.metadata.get('value'),
                    'unit': entity.metadata.get('unit'),
                    'confidence': entity.confidence
                }
            elif entity.entity_type == EntityType.DATE:
                structured['dates'].append(entity.text)
            elif entity.entity_type == EntityType.CONDITION:
                structured['conditions'].append(entity.text)
        
        return structured
        """
        Extract context around a specific numeric value
        Args:
            text: Input text
            value: Numeric value to find
            context_size: Number of characters to extract before and after
        Returns:
            Context string
        """
        value_pattern = r'\d+\.?\d*' if '.' in str(value) else r'\d+'
        
        matches = re.finditer(value_pattern, text)
        for match in matches:
            if match.group() == str(value):
                start = max(0, match.start() - context_size)
                end = min(len(text), match.end() + context_size)
                return text[start:end]
        
        return ""
