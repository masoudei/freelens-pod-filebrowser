import { Renderer } from "@freelensapp/extensions";
import { PodFsDetails } from "./components/pod-fs-details";
import { PodFsIcon } from "./components/pod-fs-icon";
import { PodFsPage } from "./components/pod-fs-page";
import { PodFsIpc } from "./ipc";

const {
  K8sApi: { Pod, detailsFor },
} = Renderer;

export default class PodFilesystemRenderer extends Renderer.LensExtension {
  async onActivate() {
    PodFsIpc.createInstance(this);
  }

  kubeObjectDetailItems = [
    detailsFor(Pod, {
      priority: 5,
      Details: PodFsDetails,
    }),
  ];

  clusterPages = [
    {
      id: "pod-filesystem",
      components: {
        Page: () => <PodFsPage />,
      },
    },
  ];

  clusterPageMenus = [
    {
      id: "pod-filesystem",
      title: "Pod Filesystem",
      target: { pageId: "pod-filesystem" },
      components: {
        Icon: PodFsIcon,
      },
    },
  ];
}
