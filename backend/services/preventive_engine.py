"""
Preventive Suggestions Engine
Generate actionable preventive suggestions based on risk levels and medical parameters
"""
from typing import Dict, List, Any

class PreventiveEngine:
    """Generate preventive health suggestions"""
    
    # Preventive suggestions database
    SUGGESTIONS = {
        'diabetes': {
            'high': [
                'Consult with an endocrinologist or your primary care doctor immediately',
                'Implement structured diabetes management plan',
                'Maintain blood glucose monitoring with frequent tests',
                'Follow a low glycemic index diet with controlled carbohydrates',
                'Exercise for at least 150 minutes per week (moderate intensity)',
                'Avoid sugary drinks and processed foods',
                'Monitor weight and maintain healthy BMI',
                'Manage stress through meditation or yoga'
            ],
            'medium': [
                'Schedule regular checkups with your doctor (every 3-6 months)',
                'Increase physical activity gradually (30 minutes daily)',
                'Reduce refined sugar and refined carbohydrates',
                'Include more whole grains, vegetables, and lean proteins',
                'Monitor weight and aim for gradual weight loss if overweight',
                'Limit alcohol consumption',
                'Sleep 7-9 hours per night',
                'Manage stress effectively'
            ],
            'low': [
                'Continue healthy lifestyle habits',
                'Regular exercise (150+ minutes per week)',
                'Balanced diet with whole grains and vegetables',
                'Annual health checkups',
                'Maintain healthy weight',
                'Monitor blood glucose levels if you have risk factors',
                'Reduce stress and get adequate sleep'
            ]
        },
        'heart_disease': {
            'high': [
                'Seek immediate cardiac evaluation from a cardiologist',
                'Follow strict dietary modifications (low sodium, low saturated fat)',
                'Start prescribed medications as directed',
                'Engage in cardiac rehabilitation program if available',
                'Limit physical exertion; exercise only as approved by doctor',
                'Monitor blood pressure daily',
                'Quit smoking immediately',
                'Reduce stress and avoid stressful situations'
            ],
            'medium': [
                'Schedule regular cardiology checkups',
                'Adopt Mediterranean or DASH diet',
                'Exercise 30 minutes, 5 days per week (with doctor approval)',
                'Reduce sodium intake to less than 2300mg daily',
                'Limit saturated fats and trans fats',
                'Maintain healthy cholesterol levels',
                'Manage stress through relaxation techniques',
                'Quit smoking and avoid secondhand smoke'
            ],
            'low': [
                'Maintain cardiovascular fitness with regular exercise',
                'Eat heart-healthy diet rich in fruits, vegetables, and whole grains',
                'Monitor cholesterol and blood pressure regularly',
                'Maintain healthy weight',
                'Limit alcohol consumption',
                'Avoid smoking',
                'Manage stress effectively',
                'Regular health checkups'
            ]
        },
        'hypertension': {
            'high': [
                'Consult cardiologist or nephrologist immediately',
                'Start or adjust blood pressure medications as prescribed',
                'Monitor blood pressure twice daily at home',
                'Strict sodium restriction (less than 1500mg daily)',
                'Avoid high-sodium processed foods',
                'Engage in moderate exercise with medical clearance',
                'Limit alcohol significantly',
                'Manage stress through counseling or medication if needed'
            ],
            'medium': [
                'Regular monitoring of blood pressure (at least weekly)',
                'Reduce sodium intake (aim for less than 2300mg daily)',
                'Exercise 30-60 minutes, 4-7 days per week',
                'DASH diet (fruits, vegetables, whole grains, lean proteins)',
                'Maintain healthy weight',
                'Limit alcohol to moderate amounts',
                'Practice relaxation techniques',
                'Ensure adequate sleep'
            ],
            'low': [
                'Maintain normal blood pressure through healthy lifestyle',
                'Regular exercise and physical activity',
                'Moderate sodium intake',
                'Healthy diet with fruits and vegetables',
                'Maintain healthy weight',
                'Limit alcohol',
                'Manage stress',
                'Annual blood pressure checks'
            ]
        },
        'cholesterol': {
            'high': [
                'Start statin therapy as recommended by your doctor',
                'Strict dietary changes: eliminate trans fats, reduce saturated fats',
                'Increase fiber intake with oats, beans, and vegetables',
                'Regular exercise (30 minutes daily)',
                'Maintain cholesterol-reducing diet (plant sterols, fish oils)',
                'Achieve and maintain healthy weight',
                'Quit smoking',
                'Regular lipid panel tests (every 3-6 months initially)'
            ],
            'medium': [
                'Increase soluble fiber intake (oatmeal, beans, apples)',
                'Include omega-3 rich foods (fatty fish, flaxseed)',
                'Replace saturated fats with unsaturated fats',
                'Exercise 30-45 minutes, 5 days per week',
                'Achieve healthy body weight',
                'Limit trans fats and processed foods',
                'Increase plant-based foods',
                'Regular cholesterol monitoring'
            ],
            'low': [
                'Maintain healthy diet with balanced nutrition',
                'Continue regular physical activity',
                'Include heart-healthy foods in diet',
                'Monitor weight',
                'Annual lipid panel testing',
                'Maintain healthy lifestyle',
                'Avoid smoking',
                'Manage stress effectively'
            ]
        }
    }
    
    def __init__(self):
        """Initialize preventive engine"""
        self.suggestions_cache = {}
    
    def get_suggestions(self, disease: str, risk_level: str, parameters: Dict[str, Any] = None) -> List[str]:
        """
        Get preventive suggestions for a specific disease and risk level
        Args:
            disease: Disease name (diabetes, heart_disease, hypertension, cholesterol)
            risk_level: Risk level (Low, Medium, High)
            parameters: Medical parameters for personalization
        Returns:
            List of suggestions
        """
        disease_lower = disease.lower()
        risk_level_lower = risk_level.lower()
        
        if disease_lower not in self.SUGGESTIONS:
            return []
        
        if risk_level_lower not in self.SUGGESTIONS[disease_lower]:
            return []
        
        suggestions = self.SUGGESTIONS[disease_lower][risk_level_lower].copy()
        
        # Personalize suggestions based on parameters
        if parameters:
            suggestions = self._personalize_suggestions(suggestions, disease_lower, parameters)
        
        return suggestions
    
    def _personalize_suggestions(self, suggestions: List[str], disease: str, parameters: Dict[str, Any]) -> List[str]:
        """
        Personalize suggestions based on individual parameters
        Args:
            suggestions: General suggestions
            disease: Disease name
            parameters: Medical parameters
        Returns:
            Personalized suggestions
        """
        personalized = suggestions.copy()
        
        # Add specific parameter-based suggestions
        if disease == 'diabetes':
            glucose = parameters.get('glucose', {}).get('value', 0)
            if glucose > 200:
                personalized.insert(0, 'Your glucose level is significantly elevated. Seek immediate medical attention.')
        
        elif disease == 'heart_disease':
            cholesterol = parameters.get('cholesterol', {}).get('value', 0)
            if cholesterol > 300:
                personalized.insert(0, 'Your cholesterol level is critically high. Schedule urgent consultation with cardiologist.')
        
        elif disease == 'hypertension':
            systolic = parameters.get('blood_pressure_systolic', {}).get('value', 0)
            if systolic > 180:
                personalized.insert(0, 'Your blood pressure is dangerously high. Seek emergency medical care.')
        
        return personalized
    
    def get_all_suggestions(self, risk_predictions: Dict[str, Dict[str, Any]], parameters: Dict[str, Any] = None) -> Dict[str, List[str]]:
        """
        Get suggestions for all diseases
        Args:
            risk_predictions: Dictionary of risk predictions from RiskPredictor
            parameters: Medical parameters
        Returns:
            Dictionary of suggestions for each disease
        """
        all_suggestions = {}
        
        for disease, risk_data in risk_predictions.items():
            risk_level = risk_data['level']
            suggestions = self.get_suggestions(disease, risk_level, parameters)
            all_suggestions[disease] = suggestions
        
        return all_suggestions
    
    def get_lifestyle_recommendations(self) -> Dict[str, List[str]]:
        """
        Get general lifestyle recommendations for health prevention
        Returns:
            Dictionary of general recommendations
        """
        return {
            'exercise': [
                'Aim for 150 minutes of moderate-intensity aerobic activity per week',
                'Include strength training 2-3 days per week',
                'Incorporate flexibility and balance exercises',
                'Start slowly if you are sedentary and gradually increase intensity'
            ],
            'nutrition': [
                'Consume a variety of colorful fruits and vegetables daily',
                'Include whole grains in at least 50% of grain intake',
                'Choose lean proteins including fish, poultry, legumes, and nuts',
                'Limit sodium to less than 2300mg per day',
                'Reduce added sugars and sugary beverages',
                'Stay hydrated with adequate water intake'
            ],
            'stress_management': [
                'Practice mindfulness meditation (10-20 minutes daily)',
                'Engage in yoga or tai chi',
                'Use deep breathing exercises when stressed',
                'Spend time in nature and outdoor activities',
                'Maintain social connections and relationships',
                'Seek counseling if experiencing chronic stress or anxiety'
            ],
            'sleep_hygiene': [
                'Sleep 7-9 hours per night',
                'Maintain consistent sleep schedule',
                'Keep bedroom cool, dark, and quiet',
                'Avoid screens 1 hour before bedtime',
                'Limit caffeine after noon',
                'Exercise regularly but not close to bedtime'
            ]
        }
