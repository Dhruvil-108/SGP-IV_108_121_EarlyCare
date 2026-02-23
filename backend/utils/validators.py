"""
Validators for medical parameters and user data
"""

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

def get_risk_level(parameter_name, value):
    """
    Determine risk level based on parameter value
    Returns: 'normal', 'warning', 'critical'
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
