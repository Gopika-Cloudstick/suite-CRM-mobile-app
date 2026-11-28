import { Share, View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { KvList } from "@/common/components/ui/Kv";
import { Sheet } from "@/common/components/ui/Sheet";
import { toast } from "@/common/utils/toast";

export interface Credentials {
	name: string;
	email: string;
	password: string;
}

interface Props {
	credentials: Credentials | null;
	onClose: () => void;
}

// Shown once after a password is generated: it is not stored anywhere readable, so it has to be shared from here.
export function CredentialsSheet({ credentials, onClose }: Props) {
	const share = () => {
		if (!credentials) return;
		Share.share({ message: `Urban Club login\nEmail: ${credentials.email}\nPassword: ${credentials.password}` }).catch(() => toast("Could not open share"));
	};
	return (
		<Sheet footer={
				<>
					<View style={{ gap: 12 }}>
						<Button label="Share" icon="chat" variant="ghost" block onPress={share} />
						<Button label="Done" block onPress={onClose} />
					</View>
				</>
			} visible={credentials !== null} title="Login details" onClose={onClose}>
			<AppText color="muted">Share these with {credentials?.name}. This password is shown only now; they can change it after signing in from Profile.</AppText>
			<Card><KvList rows={[["Email", credentials?.email ?? ""], ["Password", credentials?.password ?? ""]]} /></Card>
		</Sheet>
	);
}
