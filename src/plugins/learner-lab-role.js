// Deploy plugin for the AWS Academy Learner Lab.
//
// The Learner Lab does not allow creating IAM roles or policies.
// Architect normally creates its own "Role" for all Lambdas, so this plugin
// removes it from the CloudFormation template and uses the existing "LabRole" instead.

const LAB_ROLE = 'LabRole';

// Replaces every { Ref: 'Role' } with the name of the existing LabRole.
function replaceRoleRefs (value) {
  if (Array.isArray(value)) return value.map(replaceRoleRefs);
  if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 1 && value.Ref === 'Role') return LAB_ROLE;
    const result = {};
    for (const key of keys) result[key] = replaceRoleRefs(value[key]);
    return result;
  }
  return value;
}

module.exports = {
  deploy: {
    start ({ cloudformation }) {
      const template = replaceRoleRefs(cloudformation);
      const resources = template.Resources;

      // Remove all IAM resources Architect would create
      for (const [ name, resource ] of Object.entries(resources)) {
        if (resource.Type === 'AWS::IAM::Role' || resource.Type === 'AWS::IAM::Policy') {
          delete resources[name];
        }
      }

      // Remove dependencies on the deleted resources
      for (const resource of Object.values(resources)) {
        if (!resource.DependsOn) continue;
        const dependsOn = [].concat(resource.DependsOn).filter(dep => resources[dep]);
        if (dependsOn.length) resource.DependsOn = dependsOn;
        else delete resource.DependsOn;
      }

      return template;
    },
  },
};
