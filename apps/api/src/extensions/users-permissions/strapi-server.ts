const APP_ROLES = ["admin", "sales", "driver"] as const;

export default (plugin: any) => {
  plugin.contentTypes.user.schema.attributes.app_role = {
    type: "enumeration",
    enum: [...APP_ROLES],
    default: "sales",
    configurable: false,
  };

  return plugin;
};
