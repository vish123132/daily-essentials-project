# Kubernetes Project: Daily Inventory Application

Deploy a **Frontend (Nginx)**, a **Node.js Backend** and **MariaDB** on **AWS EKS**, using **Amazon ECR** as the private image registry.

## Documentation index (follow in order)

| Step | Document | What you do |
|------|----------|-------------|
| 1 | [docs/01-architecture.md](docs/01-architecture.md) | Understand the design and the request flow |
| 2 | [docs/02-prerequisites.md](docs/02-prerequisites.md) | Install tools, configure AWS |
| 3 | [docs/03-application-code.md](docs/03-application-code.md) | Understand the source code and test locally |
| 4 | [docs/04-docker-images.md](docs/04-docker-images.md) | Build Docker images |
| 5 | [docs/05-amazon-ecr.md](docs/05-amazon-ecr.md) | Create ECR repositories and push images |
| 6 | [docs/06-eks-cluster.md](docs/06-eks-cluster.md) | Create the EKS cluster |
| 7 | [docs/07-deploy-to-eks.md](docs/07-deploy-to-eks.md) | Apply the Kubernetes manifests |
| 8 | [docs/08-verify-and-test.md](docs/08-verify-and-test.md) | Verify the application end to end |
| 9 | [docs/09-troubleshooting.md](docs/09-troubleshooting.md) | Fix common errors |
| 10 | [docs/10-cleanup.md](docs/10-cleanup.md) | Delete everything to stop AWS charges |
| 11 | [docs/11-production-readiness.md](docs/11-production-readiness.md) | What to change for an organisation |

## Project structure

```
daily-essentials-project/
├── README.md
├── docs/                      # step-by-step documentation
├── docker-compose.yml         # optional: local test before Kubernetes
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── index.html
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── server.js
├── scripts/
│   ├── build-push.sh          # Linux / macOS / Git Bash / WSL
│   └── build-push.ps1         # Windows PowerShell
└── kubernetes/
    ├── namespace.yaml
    ├── secret.yaml
    ├── configmap.yaml
    ├── mariadb.yaml
    ├── backend.yaml
    └── frontend.yaml
```

## Quick start (all commands)

See each document for explanations. In short:

```bash
# 1. Build and push images to ECR
export AWS_REGION=us-east-2
export TAG=v1
./scripts/build-push.sh

# 2. Create the cluster (about 15-20 minutes)
eksctl create cluster --name daily-inventory-cluster --region $AWS_REGION \
  --nodegroup-name workers --node-type t3.medium --nodes 2

# 3. Put your account ID / region into the manifests
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
sed -i "s|<AWS_ACCOUNT_ID>|$ACCOUNT_ID|g; s|<AWS_REGION>|$AWS_REGION|g" kubernetes/backend.yaml kubernetes/frontend.yaml

# 4. Deploy
kubectl apply -f kubernetes/namespace.yaml
kubectl apply -f kubernetes/secret.yaml
kubectl apply -f kubernetes/configmap.yaml
kubectl apply -f kubernetes/mariadb.yaml
kubectl apply -f kubernetes/backend.yaml
kubectl apply -f kubernetes/frontend.yaml

# 5. Get the public URL
kubectl get svc frontend -n daily-inventory
```

> **Cost warning:** EKS, EC2 nodes and the Load Balancer are billed hourly. Do the cleanup in [docs/10-cleanup.md](docs/10-cleanup.md) when you finish.