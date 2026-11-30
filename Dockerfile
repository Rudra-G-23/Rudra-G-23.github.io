# Use the slim base image
FROM python:3.11-slim

# Set the folder inside the container where your code will live
WORKDIR /code

# Copy the requirements file first (better for caching)
COPY requirements.txt .

# Install dependencies
RUN pip install -r requirements.txt

# Copy the API and its knowledge base into the container
COPY main.py .
COPY chatbot-data/data.json ./chatbot-data/data.json

# Run the app
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
