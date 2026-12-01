import { appEvents } from "../events.js";
const users = [
    { id: 1, username: "Alina" }
];
export function getAllUsers() {
    return [...users];
}
export function addUser(user) {
    const alreadyExists = users.some(existingUser => existingUser.id === user.id);
    if (alreadyExists) {
        return false;
    }
    const newUser = {
        ...user,
        username: user.username.trim()
    };
    users.push(newUser);
    appEvents.emit("user:created", newUser);
    return true;
}
export function updateUser(id, username) {
    const user = users.find(user => user.id === id);
    if (!user) {
        return undefined;
    }
    user.username = username.trim();
    return user;
}
export function deleteUser(id) {
    const index = users.findIndex(user => user.id === id);
    if (index === -1) {
        return undefined;
    }
    return users.splice(index, 1)[0];
}
//# sourceMappingURL=users.js.map