@app
weather-archive

# Static frontend (public/) is served from S3 via ASAP.
# There is intentionally no "get /" route, so "/" loads public/index.html.
@static
folder public

@http
get /api/health

@aws
runtime nodejs20.x
# AWS Academy Learner Lab only allows us-east-1 and us-west-2
region us-east-1

# Uses the existing LabRole instead of creating IAM roles (Learner Lab restriction)
@plugins
learner-lab-role
