"""
Script training ulang menggunakan LightGBM (LGBMClassifier) secara lokal.
Jalankan: python train_lgbm.py
Pastikan diabetes_prediction_dataset.csv berada di folder yang sama atau sesuaikan path.
"""
import joblib
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score
from lightgbm import LGBMClassifier

df = pd.read_csv("diabetes_prediction_dataset.csv").drop_duplicates().reset_index(drop=True)
feature_cols = ['gender', 'age', 'hypertension', 'heart_disease', 'smoking_history', 'bmi', 'HbA1c_level', 'blood_glucose_level']
cat_cols = ['gender', 'smoking_history']
num_cols = ['age', 'hypertension', 'heart_disease', 'bmi', 'HbA1c_level', 'blood_glucose_level']

X_train, X_test, y_train, y_test = train_test_split(
    df[feature_cols], df['diabetes'], test_size=0.2, random_state=42, stratify=df['diabetes']
)

preprocessor = ColumnTransformer([
    ('cat', OneHotEncoder(handle_unknown='ignore'), cat_cols),
    ('num', 'passthrough', num_cols)
])

pipe = Pipeline([
    ('preprocessor', preprocessor),
    ('classifier', LGBMClassifier(n_estimators=200, learning_rate=0.05, num_leaves=31, random_state=42))
])

pipe.fit(X_train, y_train)
y_pred = pipe.predict(X_test)
y_proba = pipe.predict_proba(X_test)[:, 1]

print(f"Accuracy : {accuracy_score(y_test, y_pred)*100:.2f}%")
print(f"Precision: {precision_score(y_test, y_pred)*100:.2f}%")
print(f"Recall   : {recall_score(y_test, y_pred)*100:.2f}%")
print(f"F1-Score : {f1_score(y_test, y_pred)*100:.2f}%")
print(f"ROC-AUC  : {roc_auc_score(y_test, y_proba):.4f}")

joblib.dump(pipe, "dia_youth_model_v1.joblib")
print("Model saved to dia_youth_model_v1.joblib")
