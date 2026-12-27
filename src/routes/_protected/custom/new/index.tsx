import BackButton from "@/component/BackButton";
import CustomBookForm from "@/component/CustomBookForm";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_protected/custom/new/")({ component: RouteComponent });

function RouteComponent() {
    return (
        <main className="ios:mb-28 relative mb-24 flex h-fit w-full flex-col gap-6 py-6 lg:pt-25">
            <BackButton className="sticky top-6 mx-6 lg:hidden" />

            <h1 className="px-6 text-center text-2xl leading-tight font-bold tracking-wide">New book</h1>

            <CustomBookForm />
        </main>
    );
}
